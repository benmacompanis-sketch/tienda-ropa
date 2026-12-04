import { prisma } from '@/lib/prisma'
import { ErrorStock, leerBody, responder, talleSchema, ventaSchema } from '@/lib/stock/server'

/** "2026-12-04" → esa fecha (si es hoy, la hora actual; si no, mediodía de Argentina). */
function parsearFecha(fecha?: string): Date {
  const ahora = new Date()
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return ahora
  const hoyAR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(ahora)
  if (fecha === hoyAR) return ahora
  const d = new Date(`${fecha}T12:00:00-03:00`)
  return Number.isNaN(d.getTime()) ? ahora : d
}

export async function POST(request: Request) {
  return responder(request, async () => {
    const data = await leerBody(request, ventaSchema)

    await prisma.$transaction(async (tx) => {
      const malla = await tx.stockMalla.findUnique({ where: { id: data.mallaId }, include: { ventas: true } })
      if (!malla) throw new ErrorStock('Esa malla ya no existe (¿la borró alguien?)', 404)

      const talles = talleSchema.array().safeParse(malla.talles)
      const talle = talles.success ? talles.data.find((t) => t.id === data.talleId) : undefined
      if (!talle) throw new ErrorStock('Ese talle ya no existe en la malla')

      const vendidas = malla.ventas.filter((v) => v.talleId === talle.id).length
      if (vendidas >= talle.cantidad) {
        throw new ErrorStock(`No queda stock del talle ${talle.talle} (¿la vendió alguien recién?)`)
      }

      if (data.costo !== undefined && data.costo !== malla.costo) {
        await tx.stockMalla.update({ where: { id: malla.id }, data: { costo: data.costo } })
      }

      await tx.stockVenta.create({
        data: {
          mallaId: malla.id,
          talleId: talle.id,
          talle: talle.talle,
          vendedor: data.vendedor,
          precio: data.precio,
          fecha: parsearFecha(data.fecha),
        },
      })
    })
  })
}
