'use client'
import { useState } from 'react'
import { Copy, Pencil, TriangleAlert } from 'lucide-react'
import { gruposDe, mallaStats, pesos, pesosConSigno, textoMedidas, type Malla, type Venta } from '@/lib/stock/shared'
import { useCopiar } from './contexto'
import { Miniatura, Visor, mediaDe, type ItemMedia } from './Media'
import { Boton, Modal, colorPlata, cx } from './ui'
import { DetalleBadge, EstadoBadge, TalleTexto } from './MallaCard'
import VentaFila from './VentaFila'

function cm(n: number | null) {
  return n === null ? '—' : `${n.toLocaleString('es-AR')} cm`
}

export default function MallaDetalle({
  malla,
  onClose,
  onEditar,
  onVender,
  onSenar,
  onCompletar,
}: {
  malla: Malla
  onClose: () => void
  onEditar: () => void
  onVender: () => void
  onSenar: () => void
  onCompletar: (senada: Venta) => void
}) {
  const [visor, setVisor] = useState<{ items: ItemMedia[]; inicio: number } | null>(null)
  const media = mediaDe(malla)
  const copiar = useCopiar()
  const gruposDetalle = gruposDe(malla).filter((g) => g.detalle)
  const s = mallaStats(malla)
  const hayMedidas = malla.talles.some((t) => t.largo !== null || t.cintura !== null || t.botamanga !== null)

  return (
    <Modal
      titulo={malla.nombre}
      subtitulo={
        <span className="flex flex-wrap gap-1.5">
          <EstadoBadge stats={s} />
          {malla.detalles.length > 0 && (
            <DetalleBadge texto={`${malla.detalles.length} con detalle`} />
          )}
        </span>
      }
      onClose={onClose}
      cerrarAlTocarFuera
      ancho="sm:max-w-2xl"
      footer={
        <>
          <Boton variante="secundario" onClick={onEditar}>
            <Pencil size={15} /> Editar
          </Boton>
          <Boton
            variante="secundario"
            onClick={() => copiar(textoMedidas(malla), 'Medidas copiadas: pegalas en el chat')}
            aria-label="Copiar medidas para el cliente"
          >
            <Copy size={15} /> Medidas
          </Boton>
          {s.disponibles > 0 && (
            <>
              <Boton variante="sena" onClick={onSenar} className="ml-auto">
                Señar
              </Boton>
              <Boton variante="venta" onClick={onVender}>
                Vender
              </Boton>
            </>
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
                onClick={() => setVisor({ items: media, inicio: i })}
                className="snap-start shrink-0 w-40 h-40 sm:w-48 sm:h-48"
              >
                <Miniatura item={item} lado={480} className="w-full h-full rounded-2xl" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">Sin fotos ni videos. Agregalos desde “Editar”.</p>
        )}

        {gruposDetalle.length > 0 && (
          <section className="rounded-2xl border border-dashed border-orange-300 bg-orange-50 p-3.5">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-orange-800">
              <TriangleAlert size={15} />
              {gruposDetalle.length === 1 ? 'Una unidad tiene detalle' : `${gruposDetalle.length} unidades tienen detalle`}
            </h3>
            <ul className="mt-2 space-y-3">
              {gruposDetalle.map((g) => {
                const items = mediaDe(g.detalle!)
                return (
                  <li key={g.key}>
                    <p className="flex flex-wrap items-center gap-1.5 text-sm">
                      <span className="rounded-md bg-orange-200/80 px-1.5 py-px text-xs font-bold text-orange-900">
                        Talle {g.talle.talle}
                      </span>
                      <span
                        className={cx(
                          'text-xs font-medium',
                          g.vendidas ? 'text-emerald-700' : g.senadas ? 'text-violet-700' : g.propias ? 'text-amber-800' : 'text-orange-700'
                        )}
                      >
                        {g.vendidas ? 'Vendida' : g.senadas ? 'Señada' : g.propias ? 'Se la quedó un socio' : 'Disponible'}
                      </span>
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm text-orange-950">
                      {g.detalle!.nota || <span className="text-orange-700/80">No se describió qué tiene. Completalo desde “Editar”.</span>}
                    </p>
                    {items.length > 0 && (
                      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                        {items.map((item, i) => (
                          <button
                            key={item.url}
                            type="button"
                            onClick={() => setVisor({ items, inicio: i })}
                            className="h-20 w-20 shrink-0"
                            aria-label={`Ver foto del detalle del talle ${g.talle.talle}`}
                          >
                            <Miniatura item={item} lado={200} className="h-full w-full rounded-xl ring-1 ring-orange-200" />
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 px-2 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Costo{s.unidades > 1 ? ' /u' : ''}</p>
            <p className="font-semibold tabular-nums">{pesos(malla.costo)}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-2 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Cobrado</p>
            <p className="font-semibold tabular-nums">{pesos(s.recaudado)}</p>
            {s.senas > 0 && <p className="text-[11px] text-violet-700">{pesos(s.senas)} de seña</p>}
          </div>
          <div className="rounded-xl bg-slate-50 px-2 py-2.5">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Ganancia</p>
            <p className={cx('font-semibold tabular-nums', malla.ventas.length ? colorPlata(s.ganancia) : 'text-slate-400')}>
              {malla.ventas.length ? pesosConSigno(s.ganancia) : '—'}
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
                        {(s.porTalle[t.id]?.disponiblesConDetalle ?? 0) > 0 && (
                          <span className="block text-xs leading-tight text-orange-700 whitespace-nowrap">
                            {q === s.porTalle[t.id].disponiblesConDetalle
                              ? 'con detalle'
                              : `${s.porTalle[t.id].disponiblesConDetalle} con detalle`}
                          </span>
                        )}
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
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Ventas y señas</h3>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
              {malla.ventas.map((v) => (
                <VentaFila key={v.id} venta={v} malla={malla} onCompletar={onCompletar} />
              ))}
            </ul>
          </section>
        )}
      </div>

      {visor && <Visor items={visor.items} inicio={visor.inicio} onClose={() => setVisor(null)} />}
    </Modal>
  )
}
