import 'server-only'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import {
  CALCES,
  SOCIOS,
  aportesVacios,
  type Detalle,
  type Malla,
  type Socio,
  type StockData,
  type Talle,
  type Tanda,
  type Venta,
} from './shared'

// ─── Tablas ──────────────────────────────────────────────────────────────────
// Vercel no corre migraciones en el build, así que las tablas se crean solas la
// primera vez que se usa el controlador (mismo SQL que la migración, idempotente).

const DDL = [
  `CREATE TABLE IF NOT EXISTS "StockConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "clave" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockConfig_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "StockTanda" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "envio" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gastoTotal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "aportes" JSONB NOT NULL DEFAULT '{}',
    "notas" TEXT NOT NULL DEFAULT '',
    "fechaInicio" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockTanda_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "StockMalla" (
    "id" TEXT NOT NULL,
    "tandaId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "costo" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "fotos" TEXT[],
    "videos" TEXT[],
    "talles" JSONB NOT NULL DEFAULT '[]',
    "notas" TEXT NOT NULL DEFAULT '',
    "detalles" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMalla_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StockMalla_tandaId_fkey" FOREIGN KEY ("tandaId") REFERENCES "StockTanda"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "StockVenta" (
    "id" TEXT NOT NULL,
    "mallaId" TEXT NOT NULL,
    "talleId" TEXT NOT NULL,
    "talle" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'vendida',
    "vendedor" TEXT NOT NULL,
    "precio" DOUBLE PRECISION NOT NULL,
    "sena" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "senaPor" TEXT,
    "cliente" TEXT NOT NULL DEFAULT '',
    "detalleId" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockVenta_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "StockVenta_mallaId_fkey" FOREIGN KEY ("mallaId") REFERENCES "StockMalla"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  // Columnas agregadas después (por si las tablas ya existían sin ellas)
  `ALTER TABLE "StockTanda" ADD COLUMN IF NOT EXISTS "fechaInicio" TIMESTAMP(3)`,
  `ALTER TABLE "StockMalla" ADD COLUMN IF NOT EXISTS "detalles" JSONB NOT NULL DEFAULT '[]'`,
  `ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "detalleId" TEXT`,
  `ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "estado" TEXT NOT NULL DEFAULT 'vendida'`,
  `ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "sena" DOUBLE PRECISION NOT NULL DEFAULT 0`,
  `ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "senaPor" TEXT`,
  `ALTER TABLE "StockVenta" ADD COLUMN IF NOT EXISTS "cliente" TEXT NOT NULL DEFAULT ''`,
  // El detalle viejo (de toda la malla) pasa a ser una unidad del primer talle. Las columnas viejas
  // no se borran acá (las sigue leyendo un deploy anterior mientras cambia); la migración sí las borra.
  `DO $$
  BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'StockMalla' AND column_name = 'conDetalle') THEN
      UPDATE "StockMalla" SET
        "detalles" = jsonb_build_array(jsonb_build_object(
          'id', md5(random()::text || "id"),
          'talleId', "talles"->0->>'id',
          'nota', "detalleNota",
          'fotos', to_jsonb(COALESCE("detalleFotos", ARRAY[]::TEXT[])),
          'videos', to_jsonb(COALESCE("detalleVideos", ARRAY[]::TEXT[]))
        )),
        "conDetalle" = false
      WHERE "conDetalle" = true AND "detalles" = '[]'::jsonb AND jsonb_array_length("talles") > 0;
    END IF;
  END $$`,
  `CREATE INDEX IF NOT EXISTS "StockMalla_tandaId_idx" ON "StockMalla"("tandaId")`,
  `CREATE INDEX IF NOT EXISTS "StockVenta_mallaId_idx" ON "StockVenta"("mallaId")`,
]

let tablasListas: Promise<void> | null = null

export function ensureStockTables(): Promise<void> {
  if (!tablasListas) {
    tablasListas = (async () => {
      for (const sql of DDL) await prisma.$executeRawUnsafe(sql)
      if ((await prisma.stockTanda.count()) === 0) {
        await prisma.stockTanda.create({ data: { nombre: 'Tanda 1', aportes: aportesVacios() } })
      }
    })().catch((err) => {
      tablasListas = null // reintentar en el próximo request
      throw err
    })
  }
  return tablasListas
}

// ─── Clave del link ──────────────────────────────────────────────────────────

function nuevaClave() {
  return randomBytes(18).toString('base64url')
}

export async function getClave(): Promise<string> {
  await ensureStockTables()
  const cfg = await prisma.stockConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: { id: 'default', clave: nuevaClave() },
  })
  return cfg.clave
}

export async function regenerarClave(): Promise<string> {
  await ensureStockTables()
  const clave = nuevaClave()
  await prisma.stockConfig.upsert({
    where: { id: 'default' },
    update: { clave },
    create: { id: 'default', clave },
  })
  return clave
}

export async function claveValida(clave: string | null | undefined): Promise<boolean> {
  if (!clave) return false
  const real = await getClave()
  const a = Buffer.from(clave)
  const b = Buffer.from(real)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Para los route handlers: devuelve una respuesta de error si la clave no sirve. */
export async function chequearAcceso(request: Request): Promise<Response | null> {
  try {
    if (await claveValida(request.headers.get('x-stock-clave'))) return null
    return Response.json({ error: 'Link inválido o vencido. Pedí el link nuevo.' }, { status: 401 })
  } catch (err) {
    console.error('[stock] error de acceso', err)
    return Response.json({ error: 'No se pudo conectar con la base de datos.' }, { status: 500 })
  }
}

// ─── Lectura ─────────────────────────────────────────────────────────────────

function normalizarAportes(raw: unknown): Record<Socio, number> {
  const out = aportesVacios()
  if (raw && typeof raw === 'object') {
    for (const s of SOCIOS) {
      const v = Number((raw as Record<string, unknown>)[s])
      if (Number.isFinite(v)) out[s] = v
    }
  }
  return out
}

function normalizarTalles(raw: unknown): Talle[] {
  const parsed = z.array(talleSchema).safeParse(raw)
  return parsed.success ? parsed.data : []
}

// Al leer se acepta lo que haya (ej. un detalle viejo sin foto); al guardar se exige todo.
const detalleGuardadoSchema = z.object({
  id: z.string(),
  talleId: z.string(),
  nota: z.string().catch(''),
  fotos: z.array(z.string()).catch([]),
  videos: z.array(z.string()).catch([]),
})

export function normalizarDetalles(raw: unknown): Detalle[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((d) => {
    const p = detalleGuardadoSchema.safeParse(d)
    return p.success ? [p.data] : []
  })
}

export async function getStockData(): Promise<StockData> {
  await ensureStockTables()
  const tandas = await prisma.stockTanda.findMany({
    orderBy: { createdAt: 'asc' },
    include: {
      mallas: {
        orderBy: { createdAt: 'asc' },
        include: { ventas: { orderBy: { fecha: 'desc' } } },
      },
    },
  })

  return {
    tandas: tandas.map(
      (t): Tanda => ({
        id: t.id,
        nombre: t.nombre,
        envio: t.envio,
        gastoTotal: t.gastoTotal,
        aportes: normalizarAportes(t.aportes),
        notas: t.notas,
        fechaInicio: (t.fechaInicio ?? t.createdAt).toISOString(),
        createdAt: t.createdAt.toISOString(),
        mallas: t.mallas.map(
          (m): Malla => ({
            id: m.id,
            tandaId: m.tandaId,
            nombre: m.nombre,
            costo: m.costo,
            fotos: m.fotos,
            videos: m.videos,
            talles: normalizarTalles(m.talles),
            notas: m.notas,
            detalles: normalizarDetalles(m.detalles),
            createdAt: m.createdAt.toISOString(),
            ventas: m.ventas.map(
              (v): Venta => ({
                id: v.id,
                mallaId: v.mallaId,
                talleId: v.talleId,
                talle: v.talle,
                estado: v.estado === 'senada' || v.estado === 'propia' ? v.estado : 'vendida',
                vendedor: v.vendedor as Socio,
                precio: v.precio,
                sena: v.sena,
                senaPor: (v.senaPor as Socio | null) ?? null,
                cliente: v.cliente,
                detalleId: v.detalleId ?? null,
                fecha: v.fecha.toISOString(),
              })
            ),
          })
        ),
      })
    ),
  }
}

// ─── Validación de lo que manda el navegador ─────────────────────────────────

const plata = z.number({ error: 'Monto inválido' }).min(0, 'El monto no puede ser negativo')
const medida = z.number().min(0).nullable()
const urlCloudinary = z.string().max(500).startsWith('https://res.cloudinary.com/', 'Archivo inválido')

export const talleSchema = z.object({
  id: z.string().min(1).max(64),
  talle: z.string().trim().min(1, 'Cada talle necesita un nombre (ej: M)').max(20),
  cantidad: z.number().int().min(1, 'La cantidad mínima por talle es 1').max(999),
  calce: z.enum(CALCES),
  calzaComo: z.string().trim().max(20).default(''),
  largo: medida,
  cintura: medida,
  botamanga: medida,
})

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida')

export const tandaSchema = z.object({
  nombre: z.string().trim().min(1, 'Ponele un nombre a la tanda').max(60),
  // "2026-12-04" → mediodía de Argentina de ese día
  fechaInicio: dia.optional().transform((f) => (f ? new Date(`${f}T12:00:00-03:00`) : undefined)),
  envio: plata,
  gastoTotal: plata,
  aportes: z.object(Object.fromEntries(SOCIOS.map((s) => [s, plata])) as Record<Socio, typeof plata>),
  notas: z.string().max(2000).default(''),
})

/** Una unidad con detalle: qué tiene y al menos una foto o video, obligatorios. */
export const detalleSchema = z
  .object({
    id: z.string().min(1).max(64),
    talleId: z.string().min(1).max(64),
    nota: z.string().trim().min(1, 'Contá qué tiene cada unidad con detalle').max(500),
    fotos: z.array(urlCloudinary).max(10),
    videos: z.array(urlCloudinary).max(5),
  })
  .refine((d) => d.fotos.length + d.videos.length > 0, 'Subí al menos una foto o video de cada detalle')

export const mallaSchema = z
  .object({
    tandaId: z.string().min(1),
    nombre: z.string().trim().min(1, 'Poné el nombre de la malla').max(120),
    costo: plata,
    fotos: z.array(urlCloudinary).max(30),
    videos: z.array(urlCloudinary).max(10),
    talles: z.array(talleSchema).min(1, 'Agregá al menos un talle').max(30),
    notas: z.string().max(2000).default(''),
    detalles: z.array(detalleSchema).max(200).default([]),
  })
  .superRefine((m, ctx) => {
    for (const d of m.detalles) {
      if (!m.talles.some((t) => t.id === d.talleId)) {
        ctx.addIssue({ code: 'custom', message: 'Hay un detalle de un talle que ya no está' })
        return
      }
    }
    for (const t of m.talles) {
      const n = m.detalles.filter((d) => d.talleId === t.id).length
      if (n > t.cantidad) {
        ctx.addIssue({ code: 'custom', message: `Del talle ${t.talle} hay ${t.cantidad} y marcaste ${n} con detalle` })
        return
      }
    }
  })

const fecha = z.string().max(10).optional()

export const ventaSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('venta'),
    mallaId: z.string().min(1),
    talleId: z.string().min(1, 'Elegí el talle'),
    detalleId: z.string().min(1).max(64).nullable().default(null),
    vendedor: z.enum(SOCIOS, { error: 'Elegí quién la vendió' }),
    precio: z.number({ error: 'Poné a cuánto se vendió' }).positive('Poné a cuánto se vendió'),
    costo: plata.optional(),
    fecha,
  }),
  z.object({
    tipo: z.literal('sena'),
    mallaId: z.string().min(1),
    talleId: z.string().min(1, 'Elegí el talle'),
    detalleId: z.string().min(1).max(64).nullable().default(null),
    senaPor: z.enum(SOCIOS, { error: 'Elegí quién cobró la seña' }),
    sena: z.number({ error: 'Poné cuánto salió la seña' }).positive('Poné cuánto salió la seña'),
    precio: plata.optional(), // precio total acordado (opcional)
    cliente: z.string({ error: 'Poné quién la señó' }).trim().min(1, 'Poné quién la señó').max(80),
    costo: plata.optional(),
    fecha,
  }),
  // Se la queda un socio: no entra plata, se le descuenta el costo de lo que se lleva
  z.object({
    tipo: z.literal('propia'),
    mallaId: z.string().min(1),
    talleId: z.string().min(1, 'Elegí el talle'),
    detalleId: z.string().min(1).max(64).nullable().default(null),
    socio: z.enum(SOCIOS, { error: 'Elegí quién se la queda' }),
    costo: plata.optional(),
    fecha,
  }),
])

/** Completar la venta de una malla señada */
export const completarSchema = z.object({
  vendedor: z.enum(SOCIOS, { error: 'Elegí quién la vendió' }),
  precio: z.number({ error: 'Poné el precio total' }).positive('Poné el precio total'),
  costo: plata.optional(),
  fecha,
})

/** "2026-12-04" → esa fecha (si es hoy, la hora actual; si no, mediodía de Argentina). */
export function parsearFecha(fecha?: string): Date {
  const ahora = new Date()
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return ahora
  const hoyAR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(ahora)
  if (fecha === hoyAR) return ahora
  const d = new Date(`${fecha}T12:00:00-03:00`)
  return Number.isNaN(d.getTime()) ? ahora : d
}

export class ErrorStock extends Error {
  constructor(message: string, public status = 400) {
    super(message)
  }
}

export async function leerBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let json: unknown
  try {
    json = await request.json()
  } catch {
    throw new ErrorStock('Datos inválidos')
  }
  const parsed = schema.safeParse(json)
  if (!parsed.success) throw new ErrorStock(parsed.error.issues[0]?.message ?? 'Datos inválidos')
  return parsed.data
}

/** Corre la operación y devuelve todos los datos actualizados (así todos ven lo último). */
export async function responder(request: Request, fn: () => Promise<unknown>): Promise<Response> {
  const denegado = await chequearAcceso(request)
  if (denegado) return denegado
  try {
    await fn()
    return Response.json(await getStockData())
  } catch (err) {
    if (err instanceof ErrorStock) return Response.json({ error: err.message }, { status: err.status })
    console.error('[stock]', err)
    return Response.json({ error: 'Algo salió mal, probá de nuevo.' }, { status: 500 })
  }
}
