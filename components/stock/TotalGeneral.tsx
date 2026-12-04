'use client'
import { SOCIOS, analisisTanda, diaCorto, pesos, pesosConSigno, porcentaje, tandaStats, textoDias, type Tanda } from '@/lib/stock/shared'
import { colorPlata, cx } from './ui'

export default function TotalGeneral({ tandas, onElegir }: { tandas: Tanda[]; onElegir: (id: string) => void }) {
  const filas = tandas.map((t) => ({ tanda: t, s: tandaStats(t), a: analisisTanda(t) }))
  const gasto = filas.reduce((a, f) => a + f.s.gastoTotal, 0)
  const recaudado = filas.reduce((a, f) => a + f.s.recaudado, 0)
  // Incluye al costo las que se quedaron los socios
  const ganancia = filas.reduce((a, f) => a + f.s.gananciaNeta, 0)
  const unidades = filas.reduce((a, f) => a + f.s.unidades, 0)
  const vendidas = filas.reduce((a, f) => a + f.s.vendidas, 0)
  const propias = filas.reduce((a, f) => a + f.s.propias, 0)
  const valorPropias = filas.reduce((a, f) => a + f.s.valorPropias, 0)

  const socios = SOCIOS.map((nombre) => {
    let aporte = 0
    let parte = 0
    let cobrado = 0
    let n = 0
    let propiasSocio = 0
    let descuento = 0
    for (const f of filas) {
      const p = f.s.socios.find((x) => x.nombre === nombre)!
      aporte += p.aporte
      parte += p.parteGanancia
      cobrado += p.cobrado
      n += p.vendidas
      propiasSocio += p.propias
      descuento += p.descuento
    }
    return { nombre, aporte, parte, propias: propiasSocio, descuento, seLleva: aporte + parte - descuento, cobrado, n }
  })

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-slate-900">Todas las tandas</h2>
        <p className="text-xs text-slate-500 mb-3">
          {vendidas} de {unidades} mallas vendidas
          {propias > 0 && ` · ${propias} ${propias === 1 ? 'se la quedó un socio' : 'se las quedaron ustedes'}`}
        </p>
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="py-2 pr-3 font-medium">Tanda</th>
                <th className="py-2 pr-3 font-medium text-right">Gasto</th>
                <th className="py-2 pr-3 font-medium text-right">Recaudado</th>
                <th className="py-2 pr-3 font-medium text-right">Ganancia</th>
                <th className="py-2 font-medium text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filas.map(({ tanda, s }) => (
                <tr key={tanda.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => onElegir(tanda.id)}>
                  <td className="py-2.5 pr-3 font-medium text-cyan-700 whitespace-nowrap">{tanda.nombre}</td>
                  <td className="py-2.5 pr-3 text-right">{pesos(s.gastoTotal)}</td>
                  <td className="py-2.5 pr-3 text-right">{pesos(s.recaudado)}</td>
                  <td className={cx('py-2.5 pr-3 text-right font-medium', colorPlata(s.gananciaNeta))}>
                    {pesosConSigno(s.gananciaNeta)}
                  </td>
                  <td className={cx('py-2.5 text-right', colorPlata(s.gananciaNeta))}>{porcentaje(s.porcentaje)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 font-semibold">
                <td className="py-2.5 pr-3">Total</td>
                <td className="py-2.5 pr-3 text-right">{pesos(gasto)}</td>
                <td className="py-2.5 pr-3 text-right">{pesos(recaudado)}</td>
                <td className={cx('py-2.5 pr-3 text-right', colorPlata(ganancia))}>{pesosConSigno(ganancia)}</td>
                <td className={cx('py-2.5 text-right', colorPlata(ganancia))}>
                  {porcentaje(gasto > 0 ? (ganancia / gasto) * 100 : null)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        {propias > 0 && (
          <p className="mt-2 text-xs text-slate-500">
            La ganancia cuenta al costo ({pesos(valorPropias)}) las que se quedaron ustedes: se le descuenta a cada uno de lo que se
            lleva.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-slate-900">Cuánto tardó cada tanda</h2>
        <p className="text-xs text-slate-500 mb-3">Desde que arrancó hasta que se vendió todo</p>
        <ul className="divide-y divide-slate-100">
          {filas.map(({ tanda, a }) => (
            <li key={tanda.id}>
              <button
                type="button"
                onClick={() => onElegir(tanda.id)}
                className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 py-2.5 text-left hover:bg-slate-50"
              >
                <span className="font-medium text-cyan-700">{tanda.nombre}</span>
                <span className={cx('text-right text-sm font-semibold', a.terminada ? 'text-emerald-700' : 'text-slate-900')}>
                  {a.terminada ? `Toda en ${textoDias(a.dias)}` : `${Math.round(a.pctVendido)}% en ${textoDias(a.dias)}`}
                </span>
                <span className="text-xs text-slate-500">
                  Arrancó el {diaCorto(a.inicio, true)}
                  {a.recupero && ` · recuperó la plata en ${textoDias(a.recupero.dias)}`}
                </span>
                <span className={cx('text-right text-xs', a.gananciaPorDia === null ? 'text-slate-400' : colorPlata(a.gananciaPorDia))}>
                  {a.gananciaPorDia === null ? 'sin ventas' : `${pesosConSigno(a.gananciaPorDia)} por día`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-slate-900 mb-3">Cada uno, sumando todas las tandas</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {socios.map((p) => (
            <div key={p.nombre} className="rounded-2xl bg-slate-50 p-3.5">
              <p className="font-semibold text-slate-900 mb-2">{p.nombre}</p>
              <dl className="text-xs space-y-1 tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Puso</dt>
                  <dd className="font-medium">{pesos(p.aporte)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Ganancia</dt>
                  <dd className={cx('font-medium', colorPlata(p.parte))}>{pesosConSigno(p.parte)}</dd>
                </div>
                {p.descuento > 0 && (
                  <div className="flex justify-between gap-2 text-amber-800">
                    <dt>
                      Se quedó {p.propias} {p.propias === 1 ? 'malla' : 'mallas'}
                    </dt>
                    <dd className="font-medium">−{pesos(p.descuento)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2 border-t border-slate-200 pt-1 text-sm">
                  <dt className="font-medium text-slate-700">Se lleva</dt>
                  <dd className="font-bold">{pesos(p.seLleva)}</dd>
                </div>
                <div className="flex justify-between gap-2 pt-1">
                  <dt className="text-slate-500">Vendió</dt>
                  <dd className="font-medium">
                    {p.n} {p.n === 1 ? 'malla' : 'mallas'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Cobró</dt>
                  <dd className="font-medium">{pesos(p.cobrado)}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
