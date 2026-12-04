'use client'
import { useState } from 'react'
import { SOCIOS, cobradoDe, gananciaDe, pesos, pesosConSigno, type Malla, type Socio, type Tanda, type Venta } from '@/lib/stock/shared'
import { Chip, colorPlata, cx } from './ui'
import VentaFila from './VentaFila'

export default function VentasLista({
  tanda,
  onAbrir,
  onCompletar,
}: {
  tanda: Tanda
  onAbrir: (m: Malla) => void
  onCompletar: (v: Venta) => void
}) {
  const [socio, setSocio] = useState<Socio | null>(null)

  const ventas = tanda.mallas
    .flatMap((m) => m.ventas.map((v) => ({ v, m })))
    .filter(({ v }) => !socio || v.vendedor === socio || v.senaPor === socio)
    .sort((a, b) => b.v.fecha.localeCompare(a.v.fecha))
  const nVentas = ventas.filter(({ v }) => v.estado === 'vendida').length
  const nSenas = ventas.filter(({ v }) => v.estado === 'senada').length
  const nPropias = ventas.filter(({ v }) => v.estado === 'propia').length
  const cobrado = ventas.reduce((a, { v }) => a + cobradoDe(v), 0)
  const ganancia = ventas.reduce((a, { v, m }) => a + gananciaDe(v, m.costo), 0)

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4">
        <Chip activo={!socio} onClick={() => setSocio(null)}>
          Todos
        </Chip>
        {SOCIOS.map((s) => (
          <Chip key={s} activo={socio === s} onClick={() => setSocio(s)}>
            {s}
          </Chip>
        ))}
      </div>

      <p className="text-sm text-slate-600 mt-3 mb-2 tabular-nums">
        {nVentas} {nVentas === 1 ? 'venta' : 'ventas'}
        {nSenas > 0 && ` · ${nSenas} ${nSenas === 1 ? 'seña' : 'señas'}`}
        {nPropias > 0 && ` · ${nPropias} ${nPropias === 1 ? 'se la quedó un socio' : 'se las quedaron socios'}`} ·{' '}
        {pesos(cobrado)} cobrados ·{' '}
        <span className={cx('font-semibold', colorPlata(ganancia))}>{pesosConSigno(ganancia)} de ganancia</span>
      </p>

      {ventas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
          Todavía no hay ventas ni señas{socio ? ` de ${socio}` : ''} en esta tanda.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {ventas.map(({ v, m }) => (
            <VentaFila key={v.id} venta={v} malla={m} onCompletar={onCompletar} onAbrirMalla={() => onAbrir(m)} />
          ))}
        </ul>
      )}
    </div>
  )
}
