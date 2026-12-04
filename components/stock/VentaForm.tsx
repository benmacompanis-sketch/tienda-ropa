'use client'
import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import { SOCIOS, gruposDe, mallaStats, pesos, pesosConSigno, type Malla, type Socio, type Venta } from '@/lib/stock/shared'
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
  // Qué unidad: undefined = sin elegir, null = una sin detalle, string = la del detalle con ese id
  const [unidad, setUnidad] = useState<string | null | undefined>(senada ? senada.detalleId : undefined)
  // En "venta": ¿se vendió o se la queda uno de los socios?
  const [queda, setQueda] = useState(false)
  const propia = modo === 'venta' && queda
  const [socio, setSocio] = useState<Socio | null>(null)
  const [precio, setPrecio] = useState<number | null>(senada && senada.precio > 0 ? senada.precio : null)
  const [sena, setSena] = useState<number | null>(null)
  const [cliente, setCliente] = useState('')
  const [costo, setCosto] = useState<number | null>(malla.costo > 0 ? malla.costo : null)
  const [fecha, setFecha] = useState(hoyAR())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Las opciones del talle elegido: las sanas juntas y cada una con detalle aparte
  const opciones = senada ? [] : gruposDe(malla).filter((g) => g.talle.id === talleId && g.disponibles > 0)
  const unidadElegida = senada ? senada.detalleId : opciones.length === 1 ? (opciones[0].detalle?.id ?? null) : unidad
  const detalleElegido = unidadElegida ? malla.detalles.find((d) => d.id === unidadElegida) : undefined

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
    if (unidadElegida === undefined) return setError('Elegí cuál: la que tiene detalle o una sin detalle.')
    if (!socio) {
      return setError(propia ? 'Elegí quién se la queda.' : modo === 'sena' ? 'Elegí quién cobró la seña.' : 'Elegí quién la vendió.')
    }
    const detalleId = unidadElegida

    let ok = false
    setGuardando(true)
    if (propia) {
      if (!costo) {
        setGuardando(false)
        return setError('Poné cuánto costó la malla, así se le descuenta.')
      }
      ok = await mutar(
        '/ventas',
        'POST',
        { tipo: 'propia', mallaId: malla.id, talleId, detalleId, socio, costo, fecha },
        `${socio} se la queda · se le descuentan ${pesos(costo)}`
      )
    } else if (modo === 'venta') {
      if (!precio) {
        setGuardando(false)
        return setError('Poné a cuánto se vendió.')
      }
      ok = await mutar(
        '/ventas',
        'POST',
        { tipo: 'venta', mallaId: malla.id, talleId, detalleId, vendedor: socio, precio, costo: costo ?? 0, fecha },
        `Vendida por ${socio} 🎉`
      )
    } else if (modo === 'sena') {
      if (!cliente.trim()) {
        setGuardando(false)
        return setError('Poné quién la señó.')
      }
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
        {
          tipo: 'sena',
          mallaId: malla.id,
          talleId,
          detalleId,
          senaPor: socio,
          sena,
          precio: precio ?? undefined,
          cliente: cliente.trim(),
          fecha,
        },
        `Señada por ${cliente.trim()} · ${socio} cobró ${pesos(sena)}`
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
      titulo={propia ? 'Se la queda un socio' : TITULOS[modo]}
      onClose={onClose}
      footer={
        <>
          <Boton variante="secundario" onClick={onClose} className="ml-auto">
            Cancelar
          </Boton>
          <Boton variante={modo === 'sena' || propia ? 'primario' : 'venta'} onClick={confirmar} cargando={guardando}>
            {propia ? 'Confirmar' : modo === 'sena' ? 'Confirmar seña' : 'Confirmar venta'}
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

        {modo === 'venta' && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="¿Qué pasó con la malla?">
            {[
              { v: false, label: 'Se vendió' },
              { v: true, label: 'Me la quedo yo' },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={queda === o.v}
                onClick={() => {
                  setQueda(o.v)
                  setError('')
                }}
                className={cx(
                  'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  queda === o.v ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        )}

        {error && <div className="rounded-xl bg-rose-50 text-rose-700 text-sm px-3.5 py-2.5">{error}</div>}

        {senada && (
          <div className="rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-900">
            <p>
              Seña de <strong>{pesos(senada.sena)}</strong>
              {senada.cliente && (
                <>
                  {' '}
                  que dejó <strong>{senada.cliente}</strong>
                </>
              )}
              , la cobró <strong>{senada.senaPor ?? senada.vendedor}</strong>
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
                    onClick={() => {
                      setTalleId(t.id)
                      setUnidad(undefined)
                    }}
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
                    {(stats.porTalle[t.id]?.disponiblesConDetalle ?? 0) > 0 && (
                      <TriangleAlert
                        size={12}
                        className={cx('ml-1 inline -mt-0.5', talleId === t.id ? 'text-orange-300' : 'text-orange-500')}
                        aria-label="tiene alguna con detalle"
                      />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {opciones.length > 1 && (
          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              ¿Cuál? <span className="text-rose-500">*</span>
            </span>
            <div className="grid gap-2">
              {opciones.map((g) => {
                const id = g.detalle?.id ?? null
                const activo = unidad === id
                return (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => setUnidad(id)}
                    className={cx(
                      'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors',
                      g.detalle
                        ? activo
                          ? 'border-orange-500 bg-orange-100 ring-1 ring-orange-500'
                          : 'border-dashed border-orange-300 bg-orange-50 hover:border-orange-500'
                        : activo
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white hover:border-slate-400'
                    )}
                  >
                    {g.detalle && (
                      <Miniatura item={mediaDe(g.detalle)[0]} lado={96} className="h-10 w-10 shrink-0 rounded-lg" />
                    )}
                    <span className="min-w-0">
                      <span className={cx('block font-semibold', g.detalle && 'text-orange-900')}>
                        {g.detalle ? 'La que tiene detalle' : 'Una sin detalle'}
                      </span>
                      <span
                        className={cx(
                          'block truncate text-xs',
                          g.detalle ? 'text-orange-800' : activo ? 'text-white/70' : 'text-slate-500'
                        )}
                      >
                        {g.detalle ? g.detalle.nota || 'Sin descripción' : `Quedan ${g.disponibles}`}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {detalleElegido && (
          <div className="flex gap-2 rounded-xl border border-dashed border-orange-300 bg-orange-50 px-3.5 py-2.5 text-sm text-orange-900">
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-orange-600" />
            <p>
              <strong>Ojo, esta tiene un detalle</strong>
              {detalleElegido.nota ? `: ${detalleElegido.nota}` : ''}.{!propia && ' Avisale a quien la compra.'}
            </p>
          </div>
        )}

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-1.5">
            {propia
              ? '¿Quién se la queda?'
              : modo === 'sena'
                ? '¿Quién cobró la seña?'
                : modo === 'completar'
                  ? '¿Quién la vendió? (cobró el resto)'
                  : '¿Quién la vendió?'}{' '}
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

        {propia ? (
          <>
            <Campo label="¿Cuánto costó?">{(id) => <PesosInput id={id} value={costo} onChange={setCosto} />}</Campo>
            {costoCambio && <p className="-mt-3 text-xs text-slate-500">El costo nuevo se guarda en la malla.</p>}
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p>
                No entra plata: cuenta al costo. A <strong>{socio ?? 'quien se la queda'}</strong> se le{' '}
                {costo ? (
                  <>
                    descuentan <strong className="tabular-nums">{pesos(costo)}</strong>
                  </>
                ) : (
                  'descuenta lo que costó'
                )}{' '}
                de lo que se lleva.
              </p>
              <p className="mt-0.5 text-xs text-amber-800">La tanda no gana ni pierde con esta malla.</p>
            </div>
          </>
        ) : modo === 'sena' ? (
          <>
            <Campo label={<>¿Quién la señó? <span className="text-rose-500">*</span></>}>
              {(id) => (
                <input
                  id={id}
                  className={inputCls}
                  value={cliente}
                  onChange={(e) => setCliente(e.target.value)}
                  placeholder="Nombre o Instagram"
                  maxLength={80}
                />
              )}
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="¿Cuánto salió la seña?">{(id) => <PesosInput id={id} value={sena} onChange={setSena} />}</Campo>
              <Campo label={<>Precio total <span className="text-slate-400 font-normal">(opcional)</span></>}>
                {(id) => <PesosInput id={id} value={precio} onChange={setPrecio} placeholder="Acordado" />}
              </Campo>
            </div>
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
                      <span className="font-semibold">{pesos(v.precio)}</span> · {v.talle}
                      {v.detalleId && ' ⚠️'} · {v.vendedor}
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
