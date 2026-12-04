'use client'
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { SOCIOS, pesos, pesosConSigno, type Malla, type Socio, type Tanda } from '@/lib/stock/shared'
import { useStock } from './contexto'
import { Miniatura, mediaDe } from './Media'
import { Chip, colorPlata, cx } from './ui'

export default function VentasLista({ tanda, onAbrir }: { tanda: Tanda; onAbrir: (m: Malla) => void }) {
  const { mutar } = useStock()
  const [vendedor, setVendedor] = useState<Socio | null>(null)
  const [borrando, setBorrando] = useState<string | null>(null)

  const ventas = tanda.mallas
    .flatMap((m) => m.ventas.map((v) => ({ ...v, malla: m })))
    .filter((v) => !vendedor || v.vendedor === vendedor)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
  const total = ventas.reduce((a, v) => a + v.precio, 0)
  const ganancia = ventas.reduce((a, v) => a + v.precio - v.malla.costo, 0)

  const borrar = async (id: string, desc: string) => {
    if (!window.confirm(`¿Borrar la venta de ${desc}? La malla vuelve al stock.`)) return
    setBorrando(id)
    await mutar(`/ventas/${id}`, 'DELETE', undefined, 'Venta borrada')
    setBorrando(null)
  }

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
        <Chip activo={!vendedor} onClick={() => setVendedor(null)}>
          Todos
        </Chip>
        {SOCIOS.map((s) => (
          <Chip key={s} activo={vendedor === s} onClick={() => setVendedor(s)}>
            {s}
          </Chip>
        ))}
      </div>

      <p className="text-sm text-slate-600 mt-3 mb-2 tabular-nums">
        {ventas.length} {ventas.length === 1 ? 'venta' : 'ventas'} · {pesos(total)} ·{' '}
        <span className={cx('font-semibold', colorPlata(ganancia))}>{pesosConSigno(ganancia)} de ganancia</span>
      </p>

      {ventas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
          Todavía no hay ventas{vendedor ? ` de ${vendedor}` : ''} en esta tanda.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {ventas.map((v) => {
            const g = v.precio - v.malla.costo
            return (
              <li key={v.id} className="flex items-center gap-3 px-3 py-2.5">
                <button type="button" onClick={() => onAbrir(v.malla)} className="shrink-0">
                  <Miniatura item={mediaDe(v.malla)[0]} lado={96} className="h-11 w-11 rounded-lg" />
                </button>
                <button type="button" onClick={() => onAbrir(v.malla)} className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-medium text-slate-900 truncate">{v.malla.nombre}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(v.fecha).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' })} ·
                    Talle {v.talle} · <span className="font-medium text-slate-700">{v.vendedor}</span>
                  </p>
                </button>
                <div className="text-right tabular-nums">
                  <p className="text-sm font-semibold">{pesos(v.precio)}</p>
                  <p className={cx('text-xs', colorPlata(g))}>{pesosConSigno(g)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => borrar(v.id, `${v.malla.nombre} (${v.vendedor}, ${pesos(v.precio)})`)}
                  disabled={borrando === v.id}
                  className="p-1.5 text-slate-300 hover:text-rose-500 disabled:opacity-40"
                  aria-label="Borrar venta"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
