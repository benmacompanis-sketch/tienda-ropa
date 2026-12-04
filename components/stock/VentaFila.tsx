'use client'
import { useState } from 'react'
import { Trash2, TriangleAlert } from 'lucide-react'
import { gananciaDe, pesos, pesosConSigno, type Malla, type Venta } from '@/lib/stock/shared'
import { useStock } from './contexto'
import { Miniatura, mediaDe } from './Media'
import { Boton, colorPlata, cx } from './ui'

/** Una venta o una seña, con sus acciones (completar / cancelar / borrar). */
export default function VentaFila({
  venta: v,
  malla,
  onCompletar,
  onAbrirMalla,
}: {
  venta: Venta
  malla: Malla
  onCompletar: (v: Venta) => void
  /** Si se pasa, muestra la foto y el nombre de la malla */
  onAbrirMalla?: () => void
}) {
  const { mutar } = useStock()
  const [borrando, setBorrando] = useState(false)
  const senada = v.estado === 'senada'
  const propia = v.estado === 'propia'
  const ganancia = gananciaDe(v, malla.costo)
  const detalle = v.detalleId ? malla.detalles.find((d) => d.id === v.detalleId) : undefined
  const fecha = new Date(v.fecha).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' })

  const borrar = async () => {
    const msg = senada
      ? `¿Cancelar la seña de ${pesos(v.sena)}${v.cliente ? ` (${v.cliente})` : ''}? La malla vuelve al stock y la seña deja de contar.`
      : propia
        ? `¿Deshacer que ${v.vendedor} se la quedó? La malla vuelve al stock y no se le descuenta nada.`
        : `¿Borrar la venta de ${v.vendedor} por ${pesos(v.precio)}${v.sena ? ` (incluye la seña de ${pesos(v.sena)})` : ''}? La malla vuelve al stock.`
    if (!window.confirm(msg)) return
    setBorrando(true)
    await mutar(`/ventas/${v.id}`, 'DELETE', undefined, senada ? 'Seña cancelada' : propia ? 'Volvió al stock' : 'Venta borrada')
    setBorrando(false)
  }

  const quien = senada ? (
    <>
      <span className="rounded bg-violet-100 px-1 py-px text-[10px] font-bold uppercase text-violet-700">Seña</span>{' '}
      {v.cliente ? (
        <>
          de <span className="font-medium text-slate-700">{v.cliente}</span> · cobró{' '}
        </>
      ) : (
        'cobró '
      )}
      <span className="font-medium text-slate-700">{v.senaPor ?? v.vendedor}</span>
    </>
  ) : propia ? (
    <>
      <span className="rounded bg-amber-100 px-1 py-px text-[10px] font-bold uppercase text-amber-800">Se la quedó</span>{' '}
      <span className="font-medium text-slate-700">{v.vendedor}</span>
    </>
  ) : v.senaPor && v.sena > 0 && v.senaPor !== v.vendedor ? (
    <>
      <span className="font-medium text-slate-700">{v.vendedor}</span> (seña: {v.senaPor})
    </>
  ) : (
    <span className="font-medium text-slate-700">{v.vendedor}</span>
  )

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      {onAbrirMalla && (
        <button type="button" onClick={onAbrirMalla} className="shrink-0">
          <Miniatura item={mediaDe(malla)[0]} lado={96} className="h-11 w-11 rounded-lg" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        {onAbrirMalla && (
          <button type="button" onClick={onAbrirMalla} className="block max-w-full text-left text-sm font-medium text-slate-900 truncate">
            {malla.nombre}
          </button>
        )}
        <p className="text-xs text-slate-500">
          {fecha} · Talle {v.talle} · {quien}
        </p>
        {detalle && (
          <p className="flex items-center gap-1 text-xs text-orange-700">
            <TriangleAlert size={11} className="shrink-0" />
            <span className="truncate">Con detalle: {detalle.nota || 'sin descripción'}</span>
          </p>
        )}
        {senada && (
          <Boton variante="sena" tam="sm" className="mt-1.5" onClick={() => onCompletar(v)}>
            Completar venta
          </Boton>
        )}
      </div>
      <div className="text-right tabular-nums">
        {propia ? (
          <>
            <p className="text-sm font-semibold text-amber-800">−{pesos(malla.costo)}</p>
            <p className="text-[11px] text-slate-400">al costo, de su parte</p>
          </>
        ) : (
          <>
            <p className={cx('text-sm font-semibold', senada && 'text-violet-700')}>{pesos(senada ? v.sena : v.precio)}</p>
            {senada && v.precio > 0 && <p className="text-[11px] text-slate-400">de {pesos(v.precio)}</p>}
            <p className={cx('text-xs', colorPlata(ganancia))}>{pesosConSigno(ganancia)}</p>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={borrar}
        disabled={borrando}
        className="p-1.5 text-slate-300 hover:text-rose-500 disabled:opacity-40"
        aria-label={senada ? 'Cancelar seña' : propia ? 'Deshacer: vuelve al stock' : 'Borrar venta'}
      >
        <Trash2 size={16} />
      </button>
    </li>
  )
}
