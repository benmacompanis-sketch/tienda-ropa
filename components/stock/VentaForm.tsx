'use client'
import { useState } from 'react'
import { SOCIOS, mallaStats, pesos, pesosConSigno, type Malla, type Socio } from '@/lib/stock/shared'
import { useStock } from './contexto'
import { Miniatura, mediaDe } from './Media'
import { Boton, Campo, Modal, PesosInput, colorPlata, cx, inputCls } from './ui'

export function hoyAR() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
}

export default function VentaForm({ malla, onClose }: { malla: Malla; onClose: () => void }) {
  const { mutar } = useStock()
  const stats = mallaStats(malla)
  const disponibles = malla.talles.filter((t) => (stats.porTalle[t.id]?.disponibles ?? 0) > 0)

  const [talleId, setTalleId] = useState(disponibles.length === 1 ? disponibles[0].id : '')
  const [vendedor, setVendedor] = useState<Socio | null>(null)
  const [precio, setPrecio] = useState<number | null>(null)
  const [costo, setCosto] = useState<number | null>(malla.costo > 0 ? malla.costo : null)
  const [fecha, setFecha] = useState(hoyAR())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  const ganancia = precio !== null ? precio - (costo ?? 0) : null

  const confirmar = async () => {
    setError('')
    if (!talleId) return setError('Elegí qué talle se vendió.')
    if (!vendedor) return setError('Elegí quién la vendió.')
    if (!precio) return setError('Poné a cuánto se vendió.')
    setGuardando(true)
    const ok = await mutar(
      '/ventas',
      'POST',
      { mallaId: malla.id, talleId, vendedor, precio, costo: costo ?? 0, fecha },
      `Vendida por ${vendedor} 🎉`
    )
    setGuardando(false)
    if (ok) onClose()
  }

  return (
    <Modal
      titulo="Marcar como vendida"
      onClose={onClose}
      footer={
        <>
          <Boton variante="secundario" onClick={onClose} className="ml-auto">
            Cancelar
          </Boton>
          <Boton variante="venta" onClick={confirmar} cargando={guardando}>
            Confirmar venta
          </Boton>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <Miniatura item={mediaDe(malla)[0]} lado={120} className="w-14 h-14 rounded-xl shrink-0" />
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 truncate">{malla.nombre}</p>
            <p className="text-xs text-slate-500">
              Quedan {stats.disponibles} de {stats.unidades}
            </p>
          </div>
        </div>

        {error && <div className="rounded-xl bg-rose-50 text-rose-700 text-sm px-3.5 py-2.5">{error}</div>}

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-1.5">Talle</span>
          <div className="flex flex-wrap gap-2">
            {malla.talles.map((t) => {
              const quedan = stats.porTalle[t.id]?.disponibles ?? 0
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={quedan === 0}
                  onClick={() => setTalleId(t.id)}
                  className={cx(
                    'rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors',
                    talleId === t.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400',
                    quedan === 0 && 'opacity-40 line-through cursor-not-allowed'
                  )}
                >
                  {t.talle}
                  <span className={cx('ml-1 text-xs', talleId === t.id ? 'text-white/60' : 'text-slate-400')}>
                    ({quedan})
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            ¿Quién la vendió? <span className="text-rose-500">*</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            {SOCIOS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setVendedor(s)}
                className={cx(
                  'rounded-xl border px-3 py-3 text-sm font-semibold transition-colors',
                  vendedor === s
                    ? 'bg-cyan-600 text-white border-cyan-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-cyan-400'
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="¿A cuánto se vendió?">{(id) => <PesosInput id={id} value={precio} onChange={setPrecio} />}</Campo>
          <Campo label="¿Cuánto se compró?">{(id) => <PesosInput id={id} value={costo} onChange={setCosto} />}</Campo>
        </div>
        {costo !== (malla.costo > 0 ? malla.costo : null) && (
          <p className="-mt-3 text-xs text-slate-500">El costo nuevo se guarda en la malla.</p>
        )}

        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
          <span className="text-sm text-slate-600">Ganancia de esta venta</span>
          <span className={cx('text-lg font-bold tabular-nums', ganancia === null ? 'text-slate-300' : colorPlata(ganancia))}>
            {ganancia === null ? pesos(0) : pesosConSigno(ganancia)}
          </span>
        </div>

        <Campo label="Fecha">
          {(id) => <input id={id} type="date" className={inputCls} value={fecha} max={hoyAR()} onChange={(e) => setFecha(e.target.value)} />}
        </Campo>
      </div>
    </Modal>
  )
}
