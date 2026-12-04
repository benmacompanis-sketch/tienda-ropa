// Tipos, constantes y cálculos del controlador de stock.
// Se usa tanto en el servidor como en el navegador: nada de imports de servidor acá.

export const SOCIOS = ['Jeronimo', 'Benicio', 'Bruno', 'Faustino'] as const
export type Socio = (typeof SOCIOS)[number]

export const CALCES = ['chico', 'normal', 'grande'] as const
export type Calce = (typeof CALCES)[number]

export const CALCE_LABEL: Record<Calce, string> = {
  chico: 'Calza más chico',
  normal: 'Calza normal',
  grande: 'Calza más grande',
}

export const TALLES_COMUNES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL']

export type Talle = {
  id: string
  talle: string
  cantidad: number
  calce: Calce
  calzaComo: string
  largo: number | null
  cintura: number | null
  botamanga: number | null
}

export type Venta = {
  id: string
  mallaId: string
  talleId: string
  talle: string
  /** "senada": reservada con seña, todavía no se pagó el resto */
  estado: 'vendida' | 'senada'
  /** Quién la vendió (cobró el resto). En una señada es el mismo que cobró la seña. */
  vendedor: Socio
  /** Precio total. En una señada: el acordado (0 si no se acordó). */
  precio: number
  sena: number
  senaPor: Socio | null
  cliente: string
  fecha: string
}

/** Plata que efectivamente entró por esta venta/seña. */
export function cobradoDe(v: Venta): number {
  return v.estado === 'senada' ? v.sena : v.precio
}

/** Cuánto cobró cada socio en esta venta/seña (la seña la cobra uno y el resto puede cobrarlo otro). */
export function cobrosDe(v: Venta): { socio: Socio; monto: number }[] {
  if (v.estado === 'senada') return [{ socio: v.senaPor ?? v.vendedor, monto: v.sena }]
  if (v.senaPor && v.sena > 0) {
    return [
      { socio: v.senaPor, monto: v.sena },
      { socio: v.vendedor, monto: v.precio - v.sena },
    ]
  }
  return [{ socio: v.vendedor, monto: v.precio }]
}

/** Ganancia que aporta: venta completa = precio − costo; seña = la seña entera (es plata que ya entró). */
export function gananciaDe(v: Venta, costo: number): number {
  return v.estado === 'senada' ? v.sena : v.precio - costo
}

export type Malla = {
  id: string
  tandaId: string
  nombre: string
  costo: number
  fotos: string[]
  videos: string[]
  talles: Talle[]
  notas: string
  /** Tiene algún detalle o falla (se muestra en otro color) */
  conDetalle: boolean
  detalleNota: string
  detalleFotos: string[]
  detalleVideos: string[]
  createdAt: string
  ventas: Venta[]
}

export type Tanda = {
  id: string
  nombre: string
  envio: number
  gastoTotal: number
  aportes: Record<Socio, number>
  notas: string
  createdAt: string
  mallas: Malla[]
}

export type StockData = { tandas: Tanda[] }

/** Si dice "M" y calza más grande, sugiere "L" (y al revés). */
export function sugerirCalzaComo(talle: string, calce: Calce): string {
  if (calce === 'normal') return ''
  const i = TALLES_COMUNES.indexOf(talle.trim().toUpperCase())
  if (i === -1) return ''
  const j = calce === 'grande' ? i + 1 : i - 1
  return TALLES_COMUNES[j] ?? ''
}

export function aportesVacios(): Record<Socio, number> {
  return Object.fromEntries(SOCIOS.map((s) => [s, 0])) as Record<Socio, number>
}

// ─── Cálculos ────────────────────────────────────────────────────────────────

const TOLERANCIA = 1 // pesos: diferencias menores se consideran "coincide"

export type MallaStats = {
  unidades: number
  vendidas: number
  senadas: number
  disponibles: number
  porTalle: Record<string, { vendidas: number; senadas: number; disponibles: number }>
  costoTotal: number
  recaudado: number
  senas: number
  ganancia: number
  estado: 'stock' | 'parcial' | 'senada' | 'vendida' | 'sin-talles'
}

export function mallaStats(m: Malla): MallaStats {
  const porTalle: MallaStats['porTalle'] = {}
  let unidades = 0
  for (const t of m.talles) {
    const delTalle = m.ventas.filter((x) => x.talleId === t.id)
    const v = delTalle.filter((x) => x.estado === 'vendida').length
    const s = delTalle.length - v
    porTalle[t.id] = { vendidas: v, senadas: s, disponibles: Math.max(0, t.cantidad - v - s) }
    unidades += t.cantidad
  }
  const vendidas = m.ventas.filter((v) => v.estado === 'vendida').length
  const senadas = m.ventas.length - vendidas
  const disponibles = Math.max(0, unidades - vendidas - senadas)
  const estado: MallaStats['estado'] =
    unidades === 0
      ? 'sin-talles'
      : vendidas >= unidades
        ? 'vendida'
        : disponibles === 0
          ? 'senada'
          : vendidas + senadas > 0
            ? 'parcial'
            : 'stock'
  return {
    unidades,
    vendidas,
    senadas,
    disponibles,
    porTalle,
    costoTotal: m.costo * unidades,
    recaudado: m.ventas.reduce((a, v) => a + cobradoDe(v), 0),
    senas: m.ventas.filter((v) => v.estado === 'senada').reduce((a, v) => a + v.sena, 0),
    // Ventas completas: venta − compra. Señas: se suma la seña entera.
    ganancia: m.ventas.reduce((a, v) => a + gananciaDe(v, m.costo), 0),
    estado,
  }
}

export type SocioStats = {
  nombre: Socio
  aporte: number
  vendidas: number
  cobrado: number
  parteGanancia: number
  seLleva: number
  balance: number // > 0: le tienen que dar; < 0: tiene que pasar
}

export type Transferencia = { de: Socio; a: Socio; monto: number }

export type TandaStats = {
  mallas: number
  unidades: number
  vendidas: number
  senadas: number
  senas: number
  enStock: number
  costoMallas: number
  envio: number
  calculado: number
  gastoCargado: boolean
  gastoTotal: number
  diferenciaGasto: number // gasto cargado − (costo mallas + envío)
  gastoCoincide: boolean
  recaudado: number
  costoVendido: number
  margenVendido: number
  gananciaNeta: number
  porcentaje: number | null
  valorStock: number
  sumaAportes: number
  aportesCoinciden: boolean
  socios: SocioStats[]
  transferencias: Transferencia[]
}

export function tandaStats(t: Tanda): TandaStats {
  let unidades = 0
  let vendidas = 0
  let senadas = 0
  let senas = 0
  let costoMallas = 0
  let recaudado = 0
  let costoVendido = 0
  let margenVendido = 0
  const cobrado = new Map<Socio, { n: number; monto: number }>(SOCIOS.map((s) => [s, { n: 0, monto: 0 }]))

  for (const m of t.mallas) {
    const ms = mallaStats(m)
    unidades += ms.unidades
    vendidas += ms.vendidas
    senadas += ms.senadas
    senas += ms.senas
    costoMallas += ms.costoTotal
    recaudado += ms.recaudado
    costoVendido += m.costo * ms.vendidas
    for (const v of m.ventas) {
      if (v.estado === 'vendida') {
        margenVendido += v.precio - m.costo
        const c = cobrado.get(v.vendedor)
        if (c) c.n += 1
      }
      for (const { socio, monto } of cobrosDe(v)) {
        const c = cobrado.get(socio)
        if (c) c.monto += monto
      }
    }
  }

  const calculado = costoMallas + t.envio
  const gastoCargado = t.gastoTotal > 0
  // El gasto real es lo que pagaron (si lo cargaron); si no, la suma de mallas + envío.
  const gastoTotal = gastoCargado ? t.gastoTotal : calculado
  const diferenciaGasto = gastoCargado ? t.gastoTotal - calculado : 0
  const gananciaNeta = recaudado - gastoTotal
  const sumaAportes = SOCIOS.reduce((a, s) => a + (t.aportes[s] ?? 0), 0)
  const parte = gananciaNeta / SOCIOS.length

  const socios: SocioStats[] = SOCIOS.map((s) => {
    const aporte = t.aportes[s] ?? 0
    const c = cobrado.get(s)!
    const seLleva = aporte + parte
    return {
      nombre: s,
      aporte,
      vendidas: c.n,
      cobrado: c.monto,
      parteGanancia: parte,
      seLleva,
      balance: seLleva - c.monto,
    }
  })

  return {
    mallas: t.mallas.length,
    unidades,
    vendidas,
    senadas,
    senas,
    enStock: unidades - vendidas - senadas,
    costoMallas,
    envio: t.envio,
    calculado,
    gastoCargado,
    gastoTotal,
    diferenciaGasto,
    gastoCoincide: !gastoCargado || Math.abs(diferenciaGasto) < TOLERANCIA,
    recaudado,
    costoVendido,
    margenVendido,
    gananciaNeta,
    porcentaje: gastoTotal > 0 ? (gananciaNeta / gastoTotal) * 100 : null,
    valorStock: costoMallas - costoVendido,
    sumaAportes,
    aportesCoinciden: Math.abs(sumaAportes - gastoTotal) < TOLERANCIA,
    socios,
    transferencias: calcularTransferencias(socios),
  }
}

/** Quién le pasa plata a quién para que cada uno quede con lo que le corresponde. */
export function calcularTransferencias(socios: SocioStats[]): Transferencia[] {
  const deudores = socios
    .filter((s) => s.balance <= -TOLERANCIA)
    .map((s) => ({ nombre: s.nombre, monto: -s.balance }))
    .sort((a, b) => b.monto - a.monto)
  const acreedores = socios
    .filter((s) => s.balance >= TOLERANCIA)
    .map((s) => ({ nombre: s.nombre, monto: s.balance }))
    .sort((a, b) => b.monto - a.monto)

  const out: Transferencia[] = []
  let i = 0
  let j = 0
  while (i < deudores.length && j < acreedores.length) {
    const monto = Math.min(deudores[i].monto, acreedores[j].monto)
    if (monto >= TOLERANCIA) out.push({ de: deudores[i].nombre, a: acreedores[j].nombre, monto: Math.round(monto) })
    deudores[i].monto -= monto
    acreedores[j].monto -= monto
    if (deudores[i].monto < TOLERANCIA) i++
    if (acreedores[j].monto < TOLERANCIA) j++
  }
  return out
}

// ─── Formato ─────────────────────────────────────────────────────────────────

const pesosFmt = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})

export function pesos(n: number): string {
  return pesosFmt.format(Math.round(n) || 0)
}

export function pesosConSigno(n: number): string {
  const r = Math.round(n)
  return r > 0 ? `+${pesos(r)}` : pesos(r)
}

export function porcentaje(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—'
  return `${n > 0 ? '+' : ''}${n.toLocaleString('es-AR', { maximumFractionDigits: 1 })}%`
}
