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
  /**
   * "senada": reservada con seña, todavía no se pagó el resto.
   * "propia": se la quedó un socio (`vendedor`). No entra plata: cuenta al costo de la malla y ese costo
   * se le descuenta de lo que se lleva.
   */
  estado: 'vendida' | 'senada' | 'propia'
  /** Quién la vendió (cobró el resto). En una señada es el mismo que cobró la seña. En una propia, quién se la quedó. */
  vendedor: Socio
  /** Precio total. En una señada: el acordado (0 si no se acordó). */
  precio: number
  sena: number
  senaPor: Socio | null
  cliente: string
  /** Si la unidad vendida/señada es una con detalle */
  detalleId: string | null
  fecha: string
}

/** Una unidad con algún detalle (mancha, hilo suelto…). Cada detalle es UNA unidad de un talle. */
export type Detalle = {
  id: string
  talleId: string
  nota: string
  fotos: string[]
  videos: string[]
}

/** Plata que efectivamente entró por esta venta/seña (una que se quedó un socio no trae plata). */
export function cobradoDe(v: Venta): number {
  return v.estado === 'senada' ? v.sena : v.estado === 'propia' ? 0 : v.precio
}

/** Cuánto cobró cada socio en esta venta/seña (la seña la cobra uno y el resto puede cobrarlo otro). */
export function cobrosDe(v: Venta): { socio: Socio; monto: number }[] {
  if (v.estado === 'propia') return []
  if (v.estado === 'senada') return [{ socio: v.senaPor ?? v.vendedor, monto: v.sena }]
  if (v.senaPor && v.sena > 0) {
    return [
      { socio: v.senaPor, monto: v.sena },
      { socio: v.vendedor, monto: v.precio - v.sena },
    ]
  }
  return [{ socio: v.vendedor, monto: v.precio }]
}

/**
 * Ganancia que aporta: venta completa = precio − costo; seña = la seña entera (es plata que ya entró);
 * una que se quedó un socio = 0 (se la cobra al costo, de su parte).
 */
export function gananciaDe(v: Venta, costo: number): number {
  return v.estado === 'senada' ? v.sena : v.estado === 'propia' ? 0 : v.precio - costo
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
  /** Unidades con detalle: de 3 M, puede que una sola tenga */
  detalles: Detalle[]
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
  /** Cuándo arrancó la tanda (ISO) */
  fechaInicio: string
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

/**
 * Las unidades de un talle separadas: las sin detalle juntas (detalle = null) y cada una con detalle aparte.
 */
export type GrupoUnidades = {
  key: string
  talle: Talle
  detalle: Detalle | null
  total: number
  vendidas: number
  senadas: number
  /** Las que se quedó un socio */
  propias: number
  disponibles: number
}

export function gruposDe(m: Malla): GrupoUnidades[] {
  const out: GrupoUnidades[] = []
  for (const t of m.talles) {
    const dets = m.detalles.filter((d) => d.talleId === t.id)
    const ids = new Set(dets.map((d) => d.id))
    const delTalle = m.ventas.filter((v) => v.talleId === t.id)
    // Una venta que apunta a un detalle que ya no existe cuenta como sin detalle
    const sin = delTalle.filter((v) => !v.detalleId || !ids.has(v.detalleId))
    const totalSin = Math.max(0, t.cantidad - dets.length)
    out.push({
      key: t.id,
      talle: t,
      detalle: null,
      total: totalSin,
      vendidas: sin.filter((v) => v.estado === 'vendida').length,
      senadas: sin.filter((v) => v.estado === 'senada').length,
      propias: sin.filter((v) => v.estado === 'propia').length,
      disponibles: Math.max(0, totalSin - sin.length),
    })
    for (const d of dets) {
      const v = delTalle.find((x) => x.detalleId === d.id)
      out.push({
        key: d.id,
        talle: t,
        detalle: d,
        total: 1,
        vendidas: v?.estado === 'vendida' ? 1 : 0,
        senadas: v?.estado === 'senada' ? 1 : 0,
        propias: v?.estado === 'propia' ? 1 : 0,
        disponibles: v ? 0 : 1,
      })
    }
  }
  return out
}

export type MallaStats = {
  unidades: number
  vendidas: number
  senadas: number
  /** Las que se quedó un socio, y quiénes */
  propias: number
  propiasDe: Socio[]
  disponibles: number
  /** Unidades con detalle que siguen disponibles */
  detallesDisponibles: number
  porTalle: Record<
    string,
    { vendidas: number; senadas: number; propias: number; disponibles: number; disponiblesConDetalle: number }
  >
  costoTotal: number
  recaudado: number
  senas: number
  ganancia: number
  /** 'vendida' = no queda ninguna (vendidas o que se quedó un socio) */
  estado: 'stock' | 'parcial' | 'senada' | 'vendida' | 'sin-talles'
}

export function mallaStats(m: Malla): MallaStats {
  const porTalle: MallaStats['porTalle'] = {}
  let unidades = 0
  for (const t of m.talles) {
    const delTalle = m.ventas.filter((x) => x.talleId === t.id)
    porTalle[t.id] = {
      vendidas: delTalle.filter((x) => x.estado === 'vendida').length,
      senadas: delTalle.filter((x) => x.estado === 'senada').length,
      propias: delTalle.filter((x) => x.estado === 'propia').length,
      disponibles: Math.max(0, t.cantidad - delTalle.length),
      disponiblesConDetalle: 0,
    }
    unidades += t.cantidad
  }
  const vendidas = m.ventas.filter((v) => v.estado === 'vendida').length
  const senadas = m.ventas.filter((v) => v.estado === 'senada').length
  const propiasDe = m.ventas.filter((v) => v.estado === 'propia').map((v) => v.vendedor)
  const propias = propiasDe.length
  const disponibles = Math.max(0, unidades - vendidas - senadas - propias)
  let detallesDisponibles = 0
  for (const g of gruposDe(m)) {
    if (!g.detalle || !g.disponibles) continue
    detallesDisponibles += 1
    const pt = porTalle[g.talle.id]
    if (pt) pt.disponiblesConDetalle += 1
  }
  const estado: MallaStats['estado'] =
    unidades === 0
      ? 'sin-talles'
      : vendidas + propias >= unidades
        ? 'vendida'
        : disponibles === 0
          ? 'senada'
          : vendidas + senadas + propias > 0
            ? 'parcial'
            : 'stock'
  return {
    unidades,
    vendidas,
    senadas,
    propias,
    propiasDe,
    disponibles,
    detallesDisponibles,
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
  /** Mallas que se quedó y lo que costaron (se le descuenta de lo que se lleva) */
  propias: number
  descuento: number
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
  /** Las que se quedaron los socios y cuánto costaron */
  propias: number
  valorPropias: number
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
  let propias = 0
  let valorPropias = 0
  const cobrado = new Map<Socio, { n: number; monto: number; propias: number; descuento: number }>(
    SOCIOS.map((s) => [s, { n: 0, monto: 0, propias: 0, descuento: 0 }])
  )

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
      } else if (v.estado === 'propia') {
        // Cuenta al costo de la malla: la tanda la recupera y a quien se la quedó se le descuenta
        propias += 1
        valorPropias += m.costo
        const c = cobrado.get(v.vendedor)
        if (c) {
          c.propias += 1
          c.descuento += m.costo
        }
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
  // Las que se quedaron los socios entran al costo (las "paga" cada uno de su parte)
  const gananciaNeta = recaudado + valorPropias - gastoTotal
  const sumaAportes = SOCIOS.reduce((a, s) => a + (t.aportes[s] ?? 0), 0)
  const parte = gananciaNeta / SOCIOS.length

  const socios: SocioStats[] = SOCIOS.map((s) => {
    const aporte = t.aportes[s] ?? 0
    const c = cobrado.get(s)!
    const seLleva = aporte + parte - c.descuento
    return {
      nombre: s,
      aporte,
      vendidas: c.n,
      cobrado: c.monto,
      parteGanancia: parte,
      propias: c.propias,
      descuento: c.descuento,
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
    propias,
    valorPropias,
    enStock: unidades - vendidas - senadas - propias,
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
    valorStock: costoMallas - costoVendido - valorPropias,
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

// ─── Texto para mandarle al cliente ──────────────────────────────────────────

function cm(n: number | null): string | null {
  return n === null ? null : `${n.toLocaleString('es-AR')} cm`
}

function lineaMedidas(t: Talle): string {
  const partes = [
    cm(t.largo) && `largo ${cm(t.largo)}`,
    cm(t.cintura) && `cintura ${cm(t.cintura)}`,
    cm(t.botamanga) && `botamanga ${cm(t.botamanga)}`,
  ].filter(Boolean)
  let txt = partes.length ? partes.join(' · ') : 'sin medidas cargadas'
  if (t.calce !== 'normal') {
    txt += ` (calza más ${t.calce === 'grande' ? 'grande' : 'chico'}${t.calzaComo ? `, como un ${t.calzaComo}` : ''})`
  }
  return txt
}

export type FiltroDetalle = 'todas' | 'con' | 'sin'

/**
 * Un mensaje listo para pegar en WhatsApp con las medidas de los talles disponibles
 * (si no queda ninguno, de todos). Las unidades con detalle aclaran qué tienen.
 */
export function textoMedidas(m: Malla, filtro: { talle?: string | null; detalle?: FiltroDetalle } = {}): string {
  const soloTalle = filtro.talle ?? null
  const detalle = filtro.detalle ?? 'todas'
  const grupos = gruposDe(m)
  const hayStock = grupos.some((g) => g.disponibles > 0)
  const lineas = [`*${m.nombre}*`]
  for (const t of m.talles) {
    if (soloTalle && t.talle !== soloTalle) continue
    const delTalle = grupos.filter((g) => g.talle.id === t.id)
    const sanas = delTalle.find((g) => !g.detalle)
    const conDetalle =
      detalle === 'sin' ? [] : delTalle.filter((g) => g.detalle && (!hayStock || g.disponibles > 0))
    const haySanas = detalle !== 'con' && (sanas?.total ?? 0) > 0 && (!hayStock || (sanas?.disponibles ?? 0) > 0)
    if (!haySanas && conDetalle.length === 0) continue
    lineas.push(`• Talle ${t.talle}: ${lineaMedidas(t)}`)
    for (const g of conDetalle) {
      const nota = g.detalle!.nota.trim() || 'sin descripción'
      lineas.push(`   ⚠️ ${haySanas ? 'También hay una' : 'La que queda tiene un'} con detalle: ${nota}`)
    }
  }
  if (lineas.length === 1) lineas.push(soloTalle ? `No queda en talle ${soloTalle}.` : 'Sin talles cargados.')
  return lineas.join('\n')
}

// ─── Fechas (en días de Argentina) ───────────────────────────────────────────

const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })

/** "2026-12-04" en hora de Argentina */
export function diaAR(fecha: string | Date = new Date()): string {
  return fmtDia.format(typeof fecha === 'string' ? new Date(fecha) : fecha)
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000)
}

/** "1 día", "13,8 días"; 0 → "menos de un día" */
export function textoDias(n: number): string {
  if (n < 0.5) return 'menos de un día'
  return `${n.toLocaleString('es-AR', { maximumFractionDigits: 1 })} ${n === 1 ? 'día' : 'días'}`
}

export function sumarDias(dia: string, n: number): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
}

/** "2026-12-04" → "4/12" (o "4/12/25" si es de otro año) */
export function diaCorto(dia: string, conAnio = false): string {
  const [a, m, d] = dia.split('-')
  return `${Number(d)}/${Number(m)}${conAnio ? `/${a.slice(2)}` : ''}`
}

// ─── Analíticas de una tanda ─────────────────────────────────────────────────

export type PuntoSerie = { dia: string; n: number; cobrado: number; vendidas: number }

export type AnalisisTanda = {
  inicio: string
  hoy: string
  /** Días desde que arrancó hasta hoy (o hasta que se vendió la última) */
  dias: number
  terminada: boolean
  fin: string | null
  unidades: number
  vendidas: number
  senadas: number
  /** Las que se quedaron los socios (no son ventas, pero ya no están) */
  propias: number
  /** % que ya salió: vendidas + las que se quedaron los socios */
  pctVendido: number
  /** Mallas vendidas por semana */
  porSemana: number | null
  /** A este ritmo, cuántos días faltan para venderlas todas */
  proyeccion: { dias: number; dia: string } | null
  /** Cuándo la plata cobrada (+ las que se quedaron, al costo) alcanzó lo que se gastó */
  recupero: { dia: string; dias: number } | null
  faltaRecuperar: number
  gastoTotal: number
  cobrado: number
  gananciaNeta: number
  porcentaje: number | null
  gananciaPorDia: number | null
  precioPromedio: number | null
  margenPromedio: number | null
  diasPromedioVenta: number | null
  masRapida: { malla: Malla; dias: number } | null
  sinVentas: { malla: Malla; disponibles: number }[]
  porTalle: { talle: string; unidades: number; vendidas: number; diasPromedio: number | null }[]
  detalle: { conN: number; conPromedio: number | null; sinN: number; sinPromedio: number | null } | null
  porSocio: { socio: Socio; vendidas: number; cobrado: number }[]
  serie: PuntoSerie[]
}

function promedio(ns: number[]): number | null {
  return ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : null
}

function ordenTalle(a: string, b: string): number {
  const ia = TALLES_COMUNES.indexOf(a.toUpperCase())
  const ib = TALLES_COMUNES.indexOf(b.toUpperCase())
  if (ia !== -1 && ib !== -1) return ia - ib
  if (ia !== -1) return -1
  if (ib !== -1) return 1
  return a.localeCompare(b, 'es', { numeric: true })
}

/** Talles de una lista de mallas, ordenados XS → XXXL y después el resto */
export function tallesDe(mallas: Malla[]): string[] {
  return [...new Set(mallas.flatMap((m) => m.talles.map((t) => t.talle)))].sort(ordenTalle)
}

export function analisisTanda(t: Tanda, hoy = diaAR()): AnalisisTanda {
  const s = tandaStats(t)
  const inicio = diaAR(t.fechaInicio)
  const ventas = t.mallas
    .flatMap((m) => m.ventas.map((v) => ({ v, m, dia: diaAR(v.fecha) })))
    .sort((a, b) => a.v.fecha.localeCompare(b.v.fecha))
  const completas = ventas.filter((x) => x.v.estado === 'vendida')
  const salidas = ventas.filter((x) => x.v.estado !== 'senada')
  const diasDe = (dia: string) => Math.max(0, diasEntre(inicio, dia))

  const yaSalieron = s.vendidas + s.propias
  const terminada = s.unidades > 0 && yaSalieron >= s.unidades
  const fin = terminada && salidas.length ? salidas[salidas.length - 1].dia : null
  const dias = Math.max(0, diasEntre(inicio, fin ?? hoy))

  // Ritmo y proyección (el ritmo es solo de ventas; lo que falta descuenta las que se quedaron)
  const ritmoDiario = s.vendidas / Math.max(1, dias)
  const porSemana = s.vendidas > 0 ? ritmoDiario * 7 : null
  let proyeccion: AnalisisTanda['proyeccion'] = null
  if (!terminada && s.vendidas > 0 && s.unidades > yaSalieron) {
    const faltan = Math.ceil((s.unidades - yaSalieron) / ritmoDiario)
    proyeccion = { dias: faltan, dia: sumarDias(hoy, faltan) }
  }

  // Plata cobrada día a día (las señas cuentan el día que se cobraron; las que se quedó un socio, al costo)
  const serie: PuntoSerie[] = [{ dia: inicio, n: 0, cobrado: 0, vendidas: 0 }]
  let cobrado = 0
  let vendidas = 0
  let recupero: AnalisisTanda['recupero'] = null
  for (const x of ventas) {
    cobrado += x.v.estado === 'propia' ? x.m.costo : cobradoDe(x.v)
    if (x.v.estado === 'vendida') vendidas += 1
    const dia = x.dia < inicio ? inicio : x.dia
    const ultimo = serie[serie.length - 1]
    if (ultimo.dia === dia) Object.assign(ultimo, { cobrado, vendidas })
    else serie.push({ dia, n: diasDe(dia), cobrado, vendidas })
    if (!recupero && s.gastoTotal > 0 && cobrado >= s.gastoTotal) recupero = { dia, dias: diasDe(dia) }
  }
  const hasta = fin ?? hoy
  if (serie[serie.length - 1].dia < hasta) serie.push({ dia: hasta, n: diasDe(hasta), cobrado, vendidas })

  // Promedios de las ventas completas
  const conDias = completas.map((x) => ({ ...x, dias: diasDe(x.dia) }))
  const masRapidaX = conDias.reduce<(typeof conDias)[number] | null>((a, x) => (!a || x.dias < a.dias ? x : a), null)

  const porTalleMap = new Map<string, { unidades: number; vendidas: number; dias: number[] }>()
  for (const m of t.mallas) {
    for (const tl of m.talles) {
      const e = porTalleMap.get(tl.talle) ?? { unidades: 0, vendidas: 0, dias: [] }
      e.unidades += tl.cantidad
      porTalleMap.set(tl.talle, e)
    }
  }
  for (const x of conDias) {
    const e = porTalleMap.get(x.v.talle)
    if (e) {
      e.vendidas += 1
      e.dias.push(x.dias)
    }
  }

  const esDetalle = (x: { v: Venta; m: Malla }) => !!x.v.detalleId && x.m.detalles.some((d) => d.id === x.v.detalleId)
  const con = completas.filter(esDetalle).map((x) => x.v.precio)
  const sin = completas.filter((x) => !esDetalle(x)).map((x) => x.v.precio)

  return {
    inicio,
    hoy,
    dias,
    terminada,
    fin,
    unidades: s.unidades,
    vendidas: s.vendidas,
    senadas: s.senadas,
    propias: s.propias,
    pctVendido: s.unidades ? (yaSalieron / s.unidades) * 100 : 0,
    porSemana,
    proyeccion,
    recupero,
    faltaRecuperar: Math.max(0, s.gastoTotal - s.recaudado - s.valorPropias),
    gastoTotal: s.gastoTotal,
    cobrado: s.recaudado,
    gananciaNeta: s.gananciaNeta,
    porcentaje: s.porcentaje,
    gananciaPorDia: completas.length ? s.gananciaNeta / Math.max(1, dias) : null,
    precioPromedio: promedio(completas.map((x) => x.v.precio)),
    margenPromedio: promedio(completas.map((x) => x.v.precio - x.m.costo)),
    diasPromedioVenta: promedio(conDias.map((x) => x.dias)),
    masRapida: masRapidaX ? { malla: masRapidaX.m, dias: masRapidaX.dias } : null,
    sinVentas: t.mallas
      .map((m) => ({ malla: m, st: mallaStats(m) }))
      .filter(({ st }) => st.disponibles > 0 && st.vendidas + st.senadas + st.propias === 0)
      .map(({ malla, st }) => ({ malla, disponibles: st.disponibles })),
    porTalle: [...porTalleMap.entries()]
      .map(([talle, e]) => ({ talle, unidades: e.unidades, vendidas: e.vendidas, diasPromedio: promedio(e.dias) }))
      .sort((a, b) => ordenTalle(a.talle, b.talle)),
    detalle: con.length ? { conN: con.length, conPromedio: promedio(con), sinN: sin.length, sinPromedio: promedio(sin) } : null,
    porSocio: s.socios.map((x) => ({ socio: x.nombre, vendidas: x.vendidas, cobrado: x.cobrado })),
    serie,
  }
}
