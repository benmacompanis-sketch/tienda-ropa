'use client'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { CalendarClock, Gauge, Hourglass, PiggyBank, TriangleAlert, Trophy } from 'lucide-react'
import {
  analisisTanda,
  diaCorto,
  pesos,
  pesosConSigno,
  porcentaje,
  textoDias,
  type AnalisisTanda,
  type PuntoSerie,
  type Tanda,
} from '@/lib/stock/shared'
import { colorPlata, cx } from './ui'

const dias = textoDias

const compacto = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 })

/** Ancho real del contenedor (para dibujar el gráfico sin deformar el texto). */
function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho] as const
}

function Tile({
  icono,
  label,
  valor,
  detalle,
  tonoValor,
}: {
  icono?: ReactNode
  label: string
  valor: string
  detalle?: ReactNode
  tonoValor?: string
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-3">
      <p className="flex items-center gap-1.5 text-xs text-slate-500">
        {icono}
        {label}
      </p>
      <p className={cx('mt-1 text-lg font-bold leading-tight sm:text-xl', tonoValor ?? 'text-slate-900')}>{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-slate-500">{detalle}</p>}
    </div>
  )
}

/** Barra fina de proporción (vendidas / total): pista clara y relleno del mismo tono. */
function Medidor({ valor, total, className }: { valor: number; total: number; className?: string }) {
  const pct = total > 0 ? Math.min(100, (valor / total) * 100) : 0
  return (
    <div className={cx('h-2 overflow-hidden rounded-full bg-cyan-100', className)}>
      {pct > 0 && <div className="h-full rounded-full bg-cyan-600" style={{ width: `${pct}%` }} />}
    </div>
  )
}

// ─── Gráfico: plata cobrada acumulada contra lo que se gastó ────────────────

const ALTO = 220
const M = { izq: 46, der: 14, arr: 18, aba: 26 }

function GraficoRecupero({ a }: { a: AnalisisTanda }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)
  const serie = a.serie
  const W = Math.max(ancho, 280)
  const plotW = W - M.izq - M.der
  const plotH = ALTO - M.arr - M.aba
  const maxN = Math.max(1, serie[serie.length - 1]?.n ?? 1)
  const maxY = niceMax(Math.max(a.gastoTotal, a.cobrado, 1) * 1.08)
  const x = (n: number) => M.izq + (n / maxN) * plotW
  const y = (v: number) => M.arr + plotH - (v / maxY) * plotH

  // Escalón: la plata sube el día que se cobra
  let d = `M${x(serie[0].n)},${y(serie[0].cobrado)}`
  for (let i = 1; i < serie.length; i++) d += ` H${x(serie[i].n)} V${y(serie[i].cobrado)}`
  const ultimo = serie[serie.length - 1]
  const area = `${d} V${y(0)} H${x(serie[0].n)} Z`
  const ticks = [0, maxY / 2, maxY]
  const recuperoIdx = a.recupero ? serie.findIndex((p) => p.dia === a.recupero!.dia) : -1

  const mover = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const n = ((e.clientX - r.left - M.izq) / plotW) * maxN
    let mejor = 0
    for (let i = 1; i < serie.length; i++) if (Math.abs(serie[i].n - n) < Math.abs(serie[mejor].n - n)) mejor = i
    setActivo(mejor)
  }
  const teclado = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setActivo((i) => Math.min(serie.length - 1, (i ?? -1) + 1))
    else if (e.key === 'ArrowLeft') setActivo((i) => Math.max(0, (i ?? serie.length) - 1))
    else return
    e.preventDefault()
  }
  const p: PuntoSerie | null = activo !== null ? serie[activo] : null

  return (
    <div ref={ref} className="relative">
      {ancho > 0 && (
        <svg
          width={W}
          height={ALTO}
          className="block touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-lg"
          onPointerMove={mover}
          onPointerDown={mover}
          onPointerLeave={() => setActivo(null)}
          onFocus={() => setActivo(serie.length - 1)}
          onBlur={() => setActivo(null)}
          onKeyDown={teclado}
          tabIndex={0}
          role="img"
          aria-label={`Plata cobrada acumulada: ${pesos(a.cobrado)} de ${pesos(a.gastoTotal)} gastados`}
        >
          {/* Grilla y eje Y */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.izq} x2={W - M.der} y1={y(t)} y2={y(t)} stroke="#f1f5f9" strokeWidth={1} />
              <text x={M.izq - 6} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-400 text-[11px] tabular-nums">
                {t === 0 ? '$0' : `$${compacto.format(t)}`}
              </text>
            </g>
          ))}
          {/* Eje X: inicio y hoy/fin */}
          <text x={x(0)} y={ALTO - 6} textAnchor="start" className="fill-slate-400 text-[11px]">
            {diaCorto(serie[0].dia)}
          </text>
          <text x={x(maxN)} y={ALTO - 6} textAnchor="end" className="fill-slate-400 text-[11px]">
            {a.terminada ? diaCorto(ultimo.dia) : 'Hoy'}
          </text>

          {/* Lo que se gastó: la meta a alcanzar */}
          {a.gastoTotal > 0 && (
            <g>
              <line x1={M.izq} x2={W - M.der} y1={y(a.gastoTotal)} y2={y(a.gastoTotal)} stroke="#64748b" strokeWidth={1} />
              <text x={M.izq + 4} y={y(a.gastoTotal) - 5} className="fill-slate-600 text-[11px] font-medium">
                Gasto {pesos(a.gastoTotal)}
              </text>
            </g>
          )}

          <path d={area} fill="#0891b2" fillOpacity={0.1} />
          <path d={d} fill="none" stroke="#0891b2" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {/* Cuándo se recuperó la plata */}
          {recuperoIdx > 0 && (
            <circle cx={x(serie[recuperoIdx].n)} cy={y(serie[recuperoIdx].cobrado)} r={5} fill="#059669" stroke="#fff" strokeWidth={2} />
          )}
          {/* Valor final */}
          <circle cx={x(ultimo.n)} cy={y(ultimo.cobrado)} r={4} fill="#0891b2" stroke="#fff" strokeWidth={2} />

          {/* Cruz que sigue al dedo / mouse */}
          {p && (
            <g pointerEvents="none">
              <line x1={x(p.n)} x2={x(p.n)} y1={M.arr} y2={M.arr + plotH} stroke="#94a3b8" strokeWidth={1} />
              <circle cx={x(p.n)} cy={y(p.cobrado)} r={5} fill="#0891b2" stroke="#fff" strokeWidth={2} />
            </g>
          )}
        </svg>
      )}
      {p && (
        <div
          className="pointer-events-none absolute top-1 z-10 rounded-xl bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-slate-200"
          style={
            x(p.n) > W / 2 ? { right: Math.max(4, W - x(p.n) + 10) } : { left: Math.min(W - 150, x(p.n) + 10) }
          }
        >
          <p className="text-sm font-bold text-slate-900 tabular-nums">{pesos(p.cobrado)}</p>
          <p className="text-slate-500">
            cobrado al {diaCorto(p.dia)} · día {p.n}
          </p>
          <p className="text-slate-500">
            {p.vendidas} vendida{p.vendidas === 1 ? '' : 's'}
          </p>
        </div>
      )}
    </div>
  )
}

function niceMax(v: number) {
  const pot = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * pot >= v) return m * pot
  return 10 * pot
}

// ─── Pestaña ────────────────────────────────────────────────────────────────

export default function Analisis({ tanda }: { tanda: Tanda }) {
  const a = analisisTanda(tanda)
  const hayVentas = a.vendidas + a.senadas + a.propias > 0
  const socios = [...a.porSocio].sort((x, y) => y.vendidas - x.vendidas || y.cobrado - x.cobrado)
  const maxSocio = Math.max(1, ...socios.map((s) => s.vendidas))

  if (a.unidades === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
        Cargá mallas y ventas para ver cómo viene la tanda.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* De cuándo arrancó a cuándo se vendió todo */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <p className="text-xs text-slate-500">
          Arrancó el {diaCorto(a.inicio, true)}
          {a.terminada && a.fin && ` · última venta el ${diaCorto(a.fin, true)}`}
        </p>
        {a.terminada ? (
          <p className="mt-1 text-2xl font-bold text-emerald-700 sm:text-3xl">Se vendió toda en {dias(a.dias)}</p>
        ) : (
          <p className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">{a.dias === 0 ? 'Arrancó hoy' : `Lleva ${dias(a.dias)}`}</p>
        )}
        <div className="mt-3 flex items-center gap-3">
          <Medidor valor={a.vendidas + a.propias} total={a.unidades} className="flex-1" />
          <span className="text-sm font-semibold tabular-nums">{Math.round(a.pctVendido)}%</span>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">
          {a.vendidas} de {a.unidades} vendidas
          {a.propias > 0 && (
            <span className="text-amber-800">
              {' · '}
              {a.propias === 1 ? '1 se la quedó un socio' : `${a.propias} se las quedaron ustedes`}
            </span>
          )}
          {a.senadas > 0 && <span className="text-violet-700"> · {a.senadas} señada{a.senadas > 1 ? 's' : ''}</span>}
          {!a.terminada &&
            (a.proyeccion ? (
              <>
                {' · '}a este ritmo se terminan en <strong>~{dias(a.proyeccion.dias)}</strong> (por el {diaCorto(a.proyeccion.dia)})
              </>
            ) : (
              ' · todavía no hay ventas para calcular el ritmo'
            ))}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Tile
          label="Ganancia"
          valor={pesosConSigno(a.gananciaNeta)}
          tonoValor={colorPlata(a.gananciaNeta)}
          detalle={`${porcentaje(a.porcentaje)} sobre el gasto`}
        />
        <Tile
          icono={<PiggyBank size={13} />}
          label="Recuperar lo invertido"
          valor={a.recupero ? `En ${dias(a.recupero.dias)}` : `Faltan ${pesos(a.faltaRecuperar)}`}
          tonoValor={a.recupero ? 'text-emerald-700' : 'text-slate-900'}
          detalle={a.recupero ? `El ${diaCorto(a.recupero.dia)} ya se había cobrado lo gastado` : `Cobrado ${pesos(a.cobrado)} de ${pesos(a.gastoTotal)}`}
        />
        <Tile
          icono={<Gauge size={13} />}
          label="Ritmo"
          valor={a.porSemana === null ? '—' : `${a.porSemana.toLocaleString('es-AR', { maximumFractionDigits: 1 })} por semana`}
          detalle={a.gananciaPorDia !== null ? `${pesosConSigno(a.gananciaPorDia)} de ganancia por día` : 'Sin ventas todavía'}
        />
        <Tile
          icono={<Hourglass size={13} />}
          label="Tarda en venderse"
          valor={a.diasPromedioVenta === null ? '—' : `${dias(Math.round(a.diasPromedioVenta * 10) / 10)}`}
          detalle="en promedio, desde que arrancó la tanda"
        />
        <Tile
          label="Precio promedio"
          valor={a.precioPromedio === null ? '—' : pesos(a.precioPromedio)}
          detalle="por malla vendida"
        />
        <Tile
          label="Ganancia por malla"
          valor={a.margenPromedio === null ? '—' : pesosConSigno(a.margenPromedio)}
          tonoValor={a.margenPromedio === null ? undefined : colorPlata(a.margenPromedio)}
          detalle="venta − compra, en promedio"
        />
        <Tile
          icono={<Trophy size={13} />}
          label="La más rápida"
          valor={a.masRapida ? dias(a.masRapida.dias) : '—'}
          detalle={a.masRapida ? <span className="line-clamp-1">{a.masRapida.malla.nombre}</span> : 'Sin ventas todavía'}
        />
        <Tile
          icono={<CalendarClock size={13} />}
          label={a.terminada ? 'Duró' : 'Días corriendo'}
          valor={dias(a.dias)}
          detalle={`desde el ${diaCorto(a.inicio)}`}
        />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="font-semibold text-slate-900">Plata cobrada vs. lo que se gastó</h3>
        <p className="mb-3 text-xs text-slate-500">
          Ventas y señas sumadas día a día{a.propias > 0 && ' (las que se quedaron ustedes, al costo)'}. Cuando la línea pasa el
          gasto, ya recuperaron lo invertido
          {a.recupero && <span className="text-emerald-700"> (punto verde)</span>}.
        </p>
        {hayVentas ? (
          <>
            <GraficoRecupero a={a} />
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-800">Ver los números</summary>
              <table className="mt-2 w-full text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-100 text-left text-slate-500">
                    <th className="py-1.5 pr-2 font-medium">Fecha</th>
                    <th className="py-1.5 pr-2 font-medium">Día</th>
                    <th className="py-1.5 pr-2 text-right font-medium">Cobrado</th>
                    <th className="py-1.5 text-right font-medium">Vendidas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {a.serie.map((p) => (
                    <tr key={p.dia}>
                      <td className="py-1.5 pr-2">{diaCorto(p.dia)}</td>
                      <td className="py-1.5 pr-2">{p.n}</td>
                      <td className="py-1.5 pr-2 text-right">{pesos(p.cobrado)}</td>
                      <td className="py-1.5 text-right">{p.vendidas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        ) : (
          <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
            Cuando haya ventas vas a ver acá cómo se va recuperando la plata.
          </p>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="font-semibold text-slate-900">Qué talles salen más</h3>
          <p className="mb-3 text-xs text-slate-500">Vendidas de cada talle y cuánto tardaron en promedio</p>
          <ul className="space-y-2.5">
            {a.porTalle.map((t) => (
              <li key={t.talle} className="grid grid-cols-[2.75rem_1fr_auto] items-center gap-x-3">
                <span className="text-sm font-semibold">{t.talle}</span>
                <Medidor valor={t.vendidas} total={t.unidades} />
                <span className="text-right text-sm tabular-nums">
                  {t.vendidas}/{t.unidades}
                </span>
                {t.diasPromedio !== null && (
                  <span className="col-start-2 col-end-4 text-xs text-slate-500">
                    tardaron {dias(Math.round(t.diasPromedio * 10) / 10)} en promedio
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="font-semibold text-slate-900">Quién vendió más</h3>
          <p className="mb-3 text-xs text-slate-500">Mallas vendidas y plata que cobró cada uno</p>
          <ul className="space-y-2.5">
            {socios.map((s) => (
              <li key={s.socio} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-x-3">
                <span className="truncate text-sm font-medium">{s.socio}</span>
                <Medidor valor={s.vendidas} total={maxSocio} />
                <span className="text-right text-sm tabular-nums">{s.vendidas}</span>
                <span className="col-start-2 col-end-4 text-xs text-slate-500">cobró {pesos(s.cobrado)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {a.detalle && (
        <section className="rounded-2xl border border-dashed border-orange-300 bg-orange-50 p-4 sm:p-5">
          <h3 className="flex items-center gap-1.5 font-semibold text-orange-900">
            <TriangleAlert size={15} /> Las con detalle
          </h3>
          <p className="mt-1 text-sm text-orange-950">
            {a.detalle.conN === 1
              ? `Se vendió 1 con detalle a ${pesos(a.detalle.conPromedio ?? 0)}`
              : `Se vendieron ${a.detalle.conN} con detalle a ${pesos(a.detalle.conPromedio ?? 0)} en promedio`}
            {a.detalle.sinPromedio !== null && (
              <>
                , contra {pesos(a.detalle.sinPromedio)} las sin detalle
                {a.detalle.sinPromedio > 0 && a.detalle.conPromedio !== null && (
                  <>
                    {' '}
                    (<strong>{porcentaje(((a.detalle.conPromedio - a.detalle.sinPromedio) / a.detalle.sinPromedio) * 100)}</strong>)
                  </>
                )}
              </>
            )}
            .
          </p>
        </section>
      )}

      {a.sinVentas.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <h3 className="font-semibold text-slate-900">Todavía sin vender ni señar</h3>
          <p className="mb-2 text-xs text-slate-500">
            {a.dias === 0
              ? 'La tanda arrancó hoy: todavía es temprano.'
              : a.dias < 14
                ? `Llevan ${dias(a.dias)} sin moverse.`
                : `Llevan ${dias(a.dias)} sin moverse: capaz convenga mostrarlas más o bajarles el precio.`}
          </p>
          <ul className="divide-y divide-slate-100 text-sm">
            {a.sinVentas.map(({ malla, disponibles }) => (
              <li key={malla.id} className="flex justify-between gap-3 py-2">
                <span className="truncate">{malla.nombre}</span>
                <span className="shrink-0 text-slate-500 tabular-nums">
                  {disponibles} u.
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
