'use client'
import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { SOCIOS, mallaStats, pesos, pesosConSigno, type Malla, type Socio, type Venta } from '@/lib/stock/shared'
import { useStock } from './contexto'
import { Miniatura, mediaDe } from './Media'
import { Boton, Campo, Modal, PesosInput, colorPlata, cx, inputCls } from './ui'

export function hoyAR() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
}

export type ModoVenta = 'venta' | 'sena' | 'completar'

const TITULOS: Record<ModoVenta, string> = {
  venta: 'Marcar como vendida',
  sena: 'Señar malla',
  completar: 'Completar venta',
}

export default function VentaForm({
  malla,
  modo,
  senada,
  onClose,
}: {
  malla: Malla
  modo: ModoVenta
  /** La seña a completar (solo en modo "completar") */
  senada?: Venta
  onClose: () => void
}) {
  const { mutar } = useStock()
  const stats = mallaStats(malla)
  const disponibles = malla.talles.filter((t) => (stats.porTalle[t.id]?.disponibles ?? 0) > 0)

  const [talleId, setTalleId] = useState(
    senada ? senada.talleId : disponibles.length === 1 ? disponibles[0].id : ''
  )
  const [socio, setSocio] = useState<Socio | null>(null)
  const [precio, setPrecio] = useState<number | null>(senada && senada.precio > 0 ? senada.precio : null)
  const [sena, setSena] = useState<number | null>(null)
  const [cliente, setCliente] = useState('')
  const [costo, setCosto] = useState<number | null>(malla.costo > 0 ? malla.costo : null)
  const [fecha, setFecha] = useState(hoyAR())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  // No hay precio fijo por malla: cada venta tiene el suyo. Los anteriores se muestran de referencia.
  const anteriores = malla.ventas
    .filter((v) => v.estado === 'vendida')
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 6)
  const ganancia = precio !== null ? precio - (costo ?? 0) : null
  const pagoSena = senada?.sena ?? 0
  const costoCambio = modo !== 'sena' && costo !== (malla.costo > 0 ? malla.costo : null)

  const confirmar = async () => {
    setError('')
    if (!talleId) return setError(modo === 'sena' ? 'Elegí qué talle se señó.' : 'Elegí qué talle se vendió.')
    if (!socio) return setError(modo === 'sena' ? 'Elegí quién cobró la seña.' : 'Elegí quién la vendió.')

    let ok = false
    setGuardando(true)
    if (modo === 'venta') {
      if (!precio) {
        setGuardando(false)
        return setError('Poné a cuánto se vendió.')
      }
      ok = await mutar(
        '/ventas',
        'POST',
        { tipo: 'venta', mallaId: malla.id, talleId, vendedor: socio, precio, costo: costo ?? 0, fecha },
        `Vendida por ${socio} 🎉`
      )
    } else if (modo === 'sena') {
      if (!sena) {
        setGuardando(false)
        return setError('Poné cuánto salió la seña.')
      }
      if (precio && precio < sena) {
        setGuardando(false)
        return setError('El precio acordado no puede ser menor que la seña.')
      }
      ok = await mutar(
        '/ventas',
        'POST',
        { tipo: 'sena', mallaId: malla.id, talleId, senaPor: socio, sena, precio: precio ?? undefined, cliente, fecha },
        `Señada · ${socio} cobró ${pesos(sena)}`
      )
    } else if (senada) {
      if (!precio) {
        setGuardando(false)
        return setError('Poné el precio total de la venta.')
      }
      if (precio < pagoSena) {
        setGuardando(false)
        return setError('El precio total no puede ser menor que la seña.')
      }
      ok = await mutar(
        `/ventas/${senada.id}`,
        'PATCH',
        { vendedor: socio, precio, costo: costo ?? 0, fecha },
        `Vendida por ${socio} 🎉`
      )
    }
    setGuardando(false)
    if (ok) onClose()
  }

  const talleFijo = senada ? malla.talles.find((t) => t.id === senada.talleId)?.talle ?? senada.talle : null

  return (
    <Modal
      titulo={TITULOS[modo]}
      onClose={onClose}
      footer={
        <>
          <Boton variante="secundario" onClick={onClose} className="ml-auto">
            Cancelar
          </Boton>
          <Boton variante={modo === 'sena' ? 'primario' : 'venta'} onClick={confirmar} cargando={guardando}>
            {modo === 'sena' ? 'Confirmar seña' : 'Confirmar venta'}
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
              {talleFijo ? `Talle ${talleFijo}` : `Quedan ${stats.disponibles} de ${stats.unidades}`}
            </p>
          </div>
        </div>

        {error && <div className="rounded-xl bg-rose-50 text-rose-700 text-sm px-3.5 py-2.5">{error}</div>}

        {malla.conDetalle && (
          <div className="flex gap-2 rounded-xl border border-dashed border-orange-300 bg-orange-50 px-3.5 py-2.5 text-sm text-orange-900">
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-orange-600" />
            <p>
              <strong>Ojo, tiene un detalle</strong>
              {malla.detalleNota ? `: ${malla.detalleNota}` : ''}. Avisale a quien la compra.
            </p>
          </div>
        )}

        {senada && (
          <div className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-900">
            <p>
              Seña de <strong>{pesos(senada.sena)}</strong>, la cobró <strong>{senada.senaPor ?? senada.vendedor}</strong>
              {senada.cliente && <> · para {senada.cliente}</>}
            </p>
            {senada.precio > 0 && <p className="text-xs mt-0.5">Precio acordado: {pesos(senada.precio)}</p>}
          </div>
        )}

        {!senada && (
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
        )}

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            {modo === 'sena' ? '¿Quién cobró la seña?' : modo === 'completar' ? '¿Quién la vendió? (cobró el resto)' : '¿Quién la vendió?'}{' '}
            <span className="text-rose-500">*</span>
          </span>
          <div className="grid grid-cols-2 gap-2">
            {SOCIOS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSocio(s)}
                className={cx(
                  'rounded-xl border px-3 py-3 text-sm font-semibold transition-colors',
                  socio === s
                    ? 'bg-cyan-600 text-white border-cyan-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-cyan-400'
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {modo === 'sena' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="¿Cuánto salió la seña?">{(id) => <PesosInput id={id} value={sena} onChange={setSena} />}</Campo>
              <Campo label={<>Precio total <span className="text-slate-400 font-normal">(opcional)</span></>}>
                {(id) => <PesosInput id={id} value={precio} onChange={setPrecio} placeholder="Acordado" />}
              </Campo>
            </div>
            <Campo label={<>¿Para quién? <span className="text-slate-400 font-normal">(opcional)</span></>}>
              {(id) => (
                <input
                  id={id}
                  className={inputCls}
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                  placeholder="Nombre o Instagram de quien la señó"
                />
              )}
            </Campo>
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
              <span className="text-sm text-slate-600">
                Suma a la ganancia
                {precio && sena ? <span className="block text-xs text-slate-400">Falta cobrar {pesos(precio - sena)}</span> : null}
              </span>
              <span className={cx('text-lg font-bold tabular-nums', sena ? 'text-emerald-600' : 'text-slate-300')}>
                {pesosConSigno(sena ?? 0)}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Campo label={modo === 'completar' ? 'Precio total' : '¿A cuánto se vendió?'}>
                {(id) => <PesosInput id={id} value={precio} onChange={setPrecio} />}
              </Campo>
              <Campo label="¿Cuánto se compró?">{(id) => <PesosInput id={id} value={costo} onChange={setCosto} />}</Campo>
            </div>
            {costoCambio && <p className="-mt-3 text-xs text-slate-500">El costo nuevo se guarda en la malla.</p>}
            {anteriores.length > 0 && (
              <div className="-mt-2">
                <p className="text-xs text-slate-500">
                  Cada venta lleva su precio. Antes se vendió a <span className="text-slate-400">(tocá uno para repetirlo)</span>:
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {anteriores.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setPrecio(v.precio)}
                      className={cx(
                        'rounded-lg border px-2 py-1 text-xs tabular-nums transition-colors',
                        precio === v.precio
                          ? 'border-cyan-500 bg-cyan-50 text-cyan-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                      )}
                    >
                      <span className="font-semibold">{pesos(v.precio)}</span> · {v.talle} · {v.vendedor}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-slate-50 px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600">Ganancia de esta venta</span>
                <span className={cx('text-lg font-bold tabular-nums', ganancia === null ? 'text-slate-300' : colorPlata(ganancia))}>
                  {ganancia === null ? pesos(0) : pesosConSigno(ganancia)}
                </span>
              </div>
              {senada && precio !== null && (
                <p className="text-xs text-slate-500 mt-0.5">
                  Ya se cobraron {pesos(pagoSena)} de seña · falta cobrar {pesos(Math.max(0, precio - pagoSena))}
                </p>
              )}
            </div>
          </>
        )}

        <Campo label="Fecha">
          {(id) => <input id={id} type="date" className={inputCls} value={fecha} max={hoyAR()} onChange={(e) => setFecha(e.target.value)} />}
        </Campo>
      </div>
    </Modal>
  )
}
