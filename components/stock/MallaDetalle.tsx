'use client'
import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { mallaStats, pesos, pesosConSigno, type Malla } from '@/lib/stock/shared'
import { useStock } from './contexto'
import { Miniatura, Visor, mediaDe } from './Media'
import { Boton, Modal, colorPlata, cx } from './ui'
import { EstadoBadge, TalleTexto } from './MallaCard'

function cm(n: number | null) {
  return n === null ? '—' : `${n.toLocaleString('es-AR')} cm`
}

export default function MallaDetalle({
  malla,
  onClose,
  onEditar,
  onVender,
}: {
  malla: Malla
  onClose: () => void
  onEditar: () => void
  onVender: () => void
}) {
  const { mutar } = useStock()
  const [visor, setVisor] = useState<number | null>(null)
  const [borrando, setBorrando] = useState<string | null>(null)
  const media = mediaDe(malla)
  const s = mallaStats(malla)
  const hayMedidas = malla.talles.some((t) => t.largo !== null || t.cintura !== null || t.botamanga !== null)

  const borrarVenta = async (id: string, desc: string) => {
    if (!window.confirm(`¿Borrar la venta (${desc})? La malla vuelve al stock.`)) return
    setBorrando(id)
    await mutar(`/ventas/${id}`, 'DELETE', undefined, 'Venta borrada')
    setBorrando(null)
  }

  return (
    <Modal
      titulo={malla.nombre}
      subtitulo={<EstadoBadge stats={s} />}
      onClose={onClose}
      cerrarAlTocarFuera
      ancho="sm:max-w-2xl"
      footer={
        <>
          <Boton variante="secundario" onClick={onEditar}>
            <Pencil size={15} /> Editar
          </Boton>
          {s.disponibles > 0 && (
            <Boton variante="venta" onClick={onVender} className="ml-auto">
              Marcar vendida
            </Boton>
          )}
        </>
      }
    >
      <div className="space-y-5">
        {media.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto snap-x -mx-5 px-5 pb-1">
            {media.map((item, i) => (
              <button
                key={item.url}
                type="button"
                onClick={() => setVisor(i)}
                className="snap-start shrink-0 w-40 h-40 sm:w-48 sm:h-48"
              >
                <Miniatura item={item} lado={480} className="w-full h-full rounded-2xl" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Sin fotos ni videos. Agregalos desde “Editar”.</p>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 px-2 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Costo{s.unidades > 1 ? ' /u' : ''}</p>
            <p className="font-semibold tabular-nums">{pesos(malla.costo)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-2 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Vendido</p>
            <p className="font-semibold tabular-nums">{pesos(s.recaudado)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-2 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Ganancia</p>
            <p className={cx('font-semibold tabular-nums', s.vendidas ? colorPlata(s.ganancia) : 'text-slate-400')}>
              {s.vendidas ? pesosConSigno(s.ganancia) : '—'}
            </p>
          </div>
        </div>

        <section>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Talles {hayMedidas && 'y medidas'}</h3>
          <div className="overflow-x-auto -mx-5 px-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                  <th className="py-2 pr-3 font-medium">Talle</th>
                  <th className="py-2 pr-3 font-medium">Quedan</th>
                  {hayMedidas && (
                    <>
                      <th className="py-2 pr-3 font-medium">Largo</th>
                      <th className="py-2 pr-3 font-medium">Cintura</th>
                      <th className="py-2 font-medium">Botam.</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {malla.talles.map((t) => {
                  const q = s.porTalle[t.id]?.disponibles ?? 0
                  return (
                    <tr key={t.id}>
                      <td className="py-2.5 pr-3">
                        <TalleTexto talle={t} />
                      </td>
                      <td className={cx('py-2.5 pr-3 tabular-nums', q === 0 && 'text-slate-400')}>
                        {q}/{t.cantidad}
                      </td>
                      {hayMedidas && (
                        <>
                          <td className="py-2.5 pr-3 tabular-nums whitespace-nowrap">{cm(t.largo)}</td>
                          <td className="py-2.5 pr-3 tabular-nums whitespace-nowrap">{cm(t.cintura)}</td>
                          <td className="py-2.5 tabular-nums whitespace-nowrap">{cm(t.botamanga)}</td>
                        </>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        {malla.notas && (
          <section>
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Notas</h3>
            <p className="text-sm text-slate-600 whitespace-pre-line">{malla.notas}</p>
          </section>
        )}

        {malla.ventas.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Ventas</h3>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              {malla.ventas.map((v) => {
                const fecha = new Date(v.fecha).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })
                return (
                  <li key={v.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="text-xs text-slate-400 tabular-nums w-10">{fecha}</span>
                    <span className="flex-1 min-w-0">
                      <span className="font-medium">{v.vendedor}</span>
                      <span className="text-slate-500"> · talle {v.talle}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      <span className="block font-medium">{pesos(v.precio)}</span>
                      <span className={cx('block text-xs', colorPlata(v.precio - malla.costo))}>
                        {pesosConSigno(v.precio - malla.costo)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => borrarVenta(v.id, `${v.vendedor}, ${pesos(v.precio)}`)}
                      disabled={borrando === v.id}
                      className="p-1.5 text-slate-300 hover:text-rose-500 disabled:opacity-40"
                      aria-label="Borrar venta"
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>

      {visor !== null && <Visor items={media} inicio={visor} onClose={() => setVisor(null)} />}
    </Modal>
  )
}
