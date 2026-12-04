'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Plus, RefreshCw, Search, Settings2, TriangleAlert, Waves } from 'lucide-react'
import {
  gruposDe,
  mallaStats,
  pesos,
  pesosConSigno,
  porcentaje,
  tallesDe,
  tandaStats,
  textoMedidas,
  type FiltroDetalle,
  type GrupoUnidades,
  type StockData,
  type Venta,
} from '@/lib/stock/shared'
import Analisis from './Analisis'
import { StockContext, copiarConAviso, type StockCtx } from './contexto'
import Cuentas from './Cuentas'
import MallaCard from './MallaCard'
import MallaDetalle from './MallaDetalle'
import MallaForm from './MallaForm'
import TandaForm from './TandaForm'
import TotalGeneral from './TotalGeneral'
import VentaForm, { type ModoVenta } from './VentaForm'
import VentasLista from './VentasLista'
import { Chip, Toast, colorPlata, cx, inputCls, useToast } from './ui'

type Tab = 'mallas' | 'cuentas' | 'ventas' | 'analisis'
type FiltroEstado = 'todas' | 'stock' | 'senadas' | 'vendidas'
type ModalState =
  | { tipo: 'detalle'; mallaId: string }
  | { tipo: 'malla'; mallaId?: string }
  | { tipo: 'venta'; mallaId: string; modo: ModoVenta; ventaId?: string }
  | { tipo: 'tanda'; tandaId?: string }
  | null

async function llamar(clave: string, path: string, method: string, body?: unknown): Promise<StockData> {
  let res: Response
  try {
    res = await fetch(`/api/stock${path}`, {
      method,
      cache: 'no-store',
      headers: {
        'x-stock-clave': clave,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error('Sin conexión. Fijate el internet y probá de nuevo.')
  }
  const json = await res.json().catch(() => null)
  if (!res.ok || !json) throw new Error(json?.error ?? 'Algo salió mal, probá de nuevo.')
  return json as StockData
}

export default function StockApp({ clave, inicial }: { clave: string; inicial: StockData }) {
  const [data, setData] = useState(inicial)
  const [sel, setSel] = useState<string | null>(null) // null = la última tanda
  const [tab, setTab] = useState<Tab>('mallas')
  const [filtro, setFiltro] = useState<FiltroEstado>('todas')
  const [talleF, setTalleF] = useState<string | null>(null)
  const [detalleF, setDetalleF] = useState<FiltroDetalle>('todas')
  const [busqueda, setBusqueda] = useState('')
  const [modal, setModal] = useState<ModalState>(null)
  const [refrescando, setRefrescando] = useState(false)
  const { toast, avisar, cerrar } = useToast()

  // Evita que una respuesta vieja pise una más nueva
  const seq = useRef(0)
  const aplicado = useRef(0)
  const aplicar = useCallback((id: number, d: StockData) => {
    if (id > aplicado.current) {
      aplicado.current = id
      setData(d)
    }
  }, [])

  const refrescar = useCallback(
    async (manual = false) => {
      const id = ++seq.current
      if (manual) setRefrescando(true)
      try {
        aplicar(id, await llamar(clave, '', 'GET'))
      } catch (e) {
        if (manual) avisar((e as Error).message, 'error')
      } finally {
        if (manual) setRefrescando(false)
      }
    },
    [clave, aplicar, avisar]
  )

  const mutar = useCallback<StockCtx['mutar']>(
    async (path, method, body, ok) => {
      const id = ++seq.current
      try {
        aplicar(id, await llamar(clave, path, method, body))
        if (ok) avisar(ok)
        return true
      } catch (e) {
        avisar((e as Error).message, 'error')
        return false
      }
    },
    [clave, aplicar, avisar]
  )

  // Traer lo que cargaron los demás: al volver a la pestaña y cada 30 segundos
  useEffect(() => {
    const onVis = () => document.visibilityState === 'visible' && refrescar()
    document.addEventListener('visibilitychange', onVis)
    const t = setInterval(() => document.visibilityState === 'visible' && refrescar(), 30_000)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      clearInterval(t)
    }
  }, [refrescar])

  const ctx = useMemo<StockCtx>(() => ({ clave, mutar, avisar }), [clave, mutar, avisar])

  const tandas = data.tandas
  const verTotal = sel === 'total' && tandas.length > 1
  const tanda = verTotal ? undefined : (tandas.find((t) => t.id === sel) ?? tandas[tandas.length - 1])
  const stats = useMemo(() => (tanda ? tandaStats(tanda) : null), [tanda])

  const todasLasMallas = tandas.flatMap((t) => t.mallas)
  const buscarMalla = (id: string) => todasLasMallas.find((m) => m.id === id)

  // Los filtros se aplican por unidad: "M con detalle en stock" = alguna unidad que cumpla todo junto
  const mallas = useMemo(() => {
    if (!tanda) return []
    const q = busqueda.trim().toLowerCase()
    const sinFiltros = filtro === 'todas' && !talleF && detalleF === 'todas'
    const coincide = (g: GrupoUnidades) =>
      (!talleF || g.talle.talle === talleF) &&
      (detalleF === 'todas' || (detalleF === 'con') === !!g.detalle) &&
      (filtro === 'stock'
        ? g.disponibles > 0
        : filtro === 'senadas'
          ? g.senadas > 0
          : filtro === 'vendidas'
            ? g.vendidas > 0
            : g.total > 0)
    return tanda.mallas
      .map((m) => ({ m, s: mallaStats(m) }))
      .filter(({ m }) => (sinFiltros || gruposDe(m).some(coincide)) && (!q || m.nombre.toLowerCase().includes(q)))
      .sort((a, b) => Number(a.s.disponibles === 0) - Number(b.s.disponibles === 0))
  }, [tanda, busqueda, filtro, talleF, detalleF])

  // Cuántas quedan de cada talle, y cuántas con detalle
  const talles = useMemo(() => {
    if (!tanda) return []
    const grupos = tanda.mallas.flatMap(gruposDe)
    return tallesDe(tanda.mallas).map((t) => ({
      talle: t,
      quedan: grupos.filter((g) => g.talle.talle === t).reduce((a, g) => a + g.disponibles, 0),
    }))
  }, [tanda])
  const detallesTanda = tanda ? tanda.mallas.flatMap(gruposDe).filter((g) => g.detalle) : []
  const detallesQuedan = detallesTanda.filter((g) => g.disponibles > 0).length
  const hayFiltros = filtro !== 'todas' || !!talleF || detalleF !== 'todas' || !!busqueda.trim()

  const copiarLista = () => {
    const conStock = mallas.filter(({ m }) => gruposDe(m).some((g) => g.disponibles > 0 && (!talleF || g.talle.talle === talleF)))
    if (!conStock.length) return avisar('No hay mallas disponibles con esos filtros', 'error')
    const titulo = `*Mallas disponibles${talleF ? ` en talle ${talleF}` : ''}${detalleF === 'sin' ? ' (sin detalles)' : detalleF === 'con' ? ' (con detalle)' : ''}*`
    const cuerpo = conStock.map(({ m }) => textoMedidas(m, { talle: talleF, detalle: detalleF })).join('\n\n')
    void copiarConAviso(`${titulo}\n\n${cuerpo}`, avisar, conStock.length === 1 ? 'Malla copiada: pegala en el chat' : `Copiadas ${conStock.length} mallas: pegalas en el chat`)
  }

  const cerrarModal = useCallback(() => setModal(null), [])
  const completar = (v: Venta) => setModal({ tipo: 'venta', mallaId: v.mallaId, modo: 'completar', ventaId: v.id })

  const modalMalla = modal && 'mallaId' in modal && modal.mallaId ? buscarMalla(modal.mallaId) : undefined
  const modalSenada =
    modal?.tipo === 'venta' && modal.ventaId
      ? modalMalla?.ventas.find((v) => v.id === modal.ventaId && v.estado === 'senada')
      : undefined
  const modalTanda = modal?.tipo === 'tanda' && modal.tandaId ? tandas.find((t) => t.id === modal.tandaId) : undefined

  return (
    <StockContext.Provider value={ctx}>
      <div className="min-h-dvh bg-slate-50 text-slate-900">
        {/* Encabezado */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto max-w-5xl px-4 pt-3 pb-2.5">
            <div className="flex items-center justify-between gap-3">
              <h1 className="flex items-center gap-2 text-lg font-bold tracking-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-600 text-white">
                  <Waves size={18} />
                </span>
                Stock de mallas
              </h1>
              <button
                type="button"
                onClick={() => refrescar(true)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Actualizar"
                title="Actualizar"
              >
                <RefreshCw size={18} className={cx(refrescando && 'animate-spin')} />
              </button>
            </div>
            <nav className="mt-2.5 flex gap-2 overflow-x-auto -mx-4 px-4 pb-0.5">
              {tandas.map((t) => (
                <Chip key={t.id} activo={!verTotal && tanda?.id === t.id} onClick={() => setSel(t.id)}>
                  {t.nombre}
                </Chip>
              ))}
              {tandas.length > 1 && (
                <Chip activo={verTotal} onClick={() => setSel('total')}>
                  Total
                </Chip>
              )}
              <Chip onClick={() => setModal({ tipo: 'tanda' })} className="border-dashed text-cyan-700">
                <Plus size={14} className="inline -mt-0.5" /> Nueva tanda
              </Chip>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 pt-4 pb-28">
          {verTotal ? (
            <TotalGeneral tandas={tandas} onElegir={(id) => setSel(id)} />
          ) : tanda && stats ? (
            <>
              {/* Resumen rápido */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-xl font-bold">{tanda.nombre}</h2>
                <button
                  type="button"
                  onClick={() => setModal({ tipo: 'tanda', tandaId: tanda.id })}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-white hover:text-slate-900"
                >
                  <Settings2 size={14} /> Gasto, envío y aportes
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 sm:px-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Ganancia</p>
                  <p className={cx('mt-0.5 text-base sm:text-2xl font-bold tabular-nums', colorPlata(stats.gananciaNeta))}>
                    {pesosConSigno(stats.gananciaNeta)}
                  </p>
                  <p className={cx('text-xs tabular-nums', colorPlata(stats.gananciaNeta))}>{porcentaje(stats.porcentaje)}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 sm:px-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Recaudado</p>
                  <p className="mt-0.5 text-base sm:text-2xl font-bold tabular-nums">{pesos(stats.recaudado)}</p>
                  <p className="text-xs text-slate-500 tabular-nums">de {pesos(stats.gastoTotal)} gastados</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 sm:px-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Vendidas</p>
                  <p className="mt-0.5 text-base sm:text-2xl font-bold tabular-nums">
                    {stats.vendidas}
                    <span className="text-slate-400 font-medium">/{stats.unidades}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    quedan {stats.enStock}
                    {stats.senadas > 0 && <span className="text-violet-700"> · {stats.senadas} señada{stats.senadas > 1 ? 's' : ''}</span>}
                    {stats.propias > 0 && (
                      <span className="text-amber-800">
                        {' · '}
                        {stats.propias} {stats.propias === 1 ? 'se quedó un socio' : 'se quedaron ustedes'}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {stats.gastoCargado && !stats.gastoCoincide && (
                <button
                  type="button"
                  onClick={() => setTab('cuentas')}
                  className="mt-2 flex w-full items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-left text-xs text-amber-900"
                >
                  <TriangleAlert size={14} className="shrink-0" />
                  Las mallas + el envío no coinciden con el gasto total (diferencia de {pesos(Math.abs(stats.diferenciaGasto))}).
                  <span className="ml-auto font-semibold whitespace-nowrap">Ver</span>
                </button>
              )}

              {/* Pestañas */}
              <div className="mt-4 mb-4 grid grid-cols-4 gap-1 rounded-2xl bg-slate-200/60 p-1">
                {(
                  [
                    ['mallas', `Mallas (${tanda.mallas.length})`],
                    ['cuentas', 'Cuentas'],
                    ['ventas', `Ventas (${stats.vendidas + stats.senadas + stats.propias})`],
                    ['analisis', 'Análisis'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTab(k)}
                    className={cx(
                      'rounded-xl px-1 py-2 text-[13px] font-semibold transition-colors sm:text-sm',
                      tab === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === 'mallas' && (
                <>
                  {tanda.mallas.length > 0 && (
                    <div className="mb-3 space-y-2">
                      <div className="flex gap-2">
                        <div className="relative flex-1 sm:max-w-xs">
                          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                          <input
                            className={cx(inputCls, 'pl-9')}
                            placeholder="Buscar modelo"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            aria-label="Buscar modelo"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={copiarLista}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:border-slate-400"
                          title="Copiar las medidas de lo que estás viendo, para mandarle a un cliente"
                        >
                          <Copy size={15} /> Copiar lista
                        </button>
                      </div>

                      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
                        <Chip activo={filtro === 'todas'} onClick={() => setFiltro('todas')}>
                          Todas
                        </Chip>
                        <Chip activo={filtro === 'stock'} onClick={() => setFiltro('stock')}>
                          En stock ({stats.enStock})
                        </Chip>
                        {stats.senadas > 0 && (
                          <Chip activo={filtro === 'senadas'} onClick={() => setFiltro('senadas')}>
                            Señadas ({stats.senadas})
                          </Chip>
                        )}
                        <Chip activo={filtro === 'vendidas'} onClick={() => setFiltro('vendidas')}>
                          Vendidas ({stats.vendidas})
                        </Chip>
                        {detallesTanda.length > 0 && (
                          <>
                            <span className="my-1 w-px shrink-0 bg-slate-300" aria-hidden />
                            <Chip
                              activo={detalleF === 'con'}
                              onClick={() => setDetalleF(detalleF === 'con' ? 'todas' : 'con')}
                              tono="detalle"
                            >
                              <TriangleAlert size={13} className="-mt-0.5 inline" /> Con detalle ({detallesQuedan})
                            </Chip>
                            <Chip activo={detalleF === 'sin'} onClick={() => setDetalleF(detalleF === 'sin' ? 'todas' : 'sin')}>
                              Sin detalle
                            </Chip>
                          </>
                        )}
                      </div>

                      {talles.length > 1 && (
                        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5">
                          <span className="shrink-0 text-xs font-medium text-slate-500">Talle</span>
                          <Chip activo={!talleF} onClick={() => setTalleF(null)}>
                            Todos
                          </Chip>
                          {talles.map(({ talle, quedan }) => (
                            <Chip key={talle} activo={talleF === talle} onClick={() => setTalleF(talleF === talle ? null : talle)}>
                              {talle}
                              <span className={cx('ml-1 text-xs', talleF === talle ? 'text-white/70' : 'text-slate-400')}>{quedan}</span>
                            </Chip>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {tanda.mallas.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                      <p className="font-semibold text-slate-800">Todavía no hay mallas en {tanda.nombre}</p>
                      <p className="mt-1 text-sm text-slate-500">Cargá la primera con el botón de abajo.</p>
                    </div>
                  ) : mallas.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500">
                      <p>No hay mallas que coincidan.</p>
                      {hayFiltros && (
                        <button
                          type="button"
                          className="mt-2 font-medium text-cyan-700 hover:underline"
                          onClick={() => {
                            setFiltro('todas')
                            setTalleF(null)
                            setDetalleF('todas')
                            setBusqueda('')
                          }}
                        >
                          Sacar filtros
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {mallas.map(({ m }) => (
                        <MallaCard
                          key={m.id}
                          malla={m}
                          talleFiltro={talleF}
                          onAbrir={() => setModal({ tipo: 'detalle', mallaId: m.id })}
                          onVender={() => setModal({ tipo: 'venta', mallaId: m.id, modo: 'venta' })}
                          onSenar={() => setModal({ tipo: 'venta', mallaId: m.id, modo: 'sena' })}
                          onCompletar={completar}
                        />
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setModal({ tipo: 'malla' })}
                    className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-20 inline-flex items-center gap-2 rounded-full bg-cyan-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-cyan-900/20 hover:bg-cyan-700 sm:right-[max(1rem,calc(50vw-30rem))]"
                  >
                    <Plus size={18} /> Agregar malla
                  </button>
                </>
              )}

              {tab === 'cuentas' && <Cuentas stats={stats} onEditar={() => setModal({ tipo: 'tanda', tandaId: tanda.id })} />}

              {tab === 'analisis' && <Analisis tanda={tanda} />}

              {tab === 'ventas' && (
                <VentasLista
                  tanda={tanda}
                  onAbrir={(m) => setModal({ tipo: 'detalle', mallaId: m.id })}
                  onCompletar={completar}
                />
              )}
            </>
          ) : null}
        </main>

        {/* Modales */}
        {modal?.tipo === 'detalle' && modalMalla && (
          <MallaDetalle
            malla={modalMalla}
            onClose={cerrarModal}
            onEditar={() => setModal({ tipo: 'malla', mallaId: modalMalla.id })}
            onVender={() => setModal({ tipo: 'venta', mallaId: modalMalla.id, modo: 'venta' })}
            onSenar={() => setModal({ tipo: 'venta', mallaId: modalMalla.id, modo: 'sena' })}
            onCompletar={completar}
          />
        )}
        {modal?.tipo === 'malla' && (!modal.mallaId || modalMalla) && tanda && (
          <MallaForm
            key={modal.mallaId ?? 'nueva'}
            malla={modalMalla}
            tandaId={tanda.id}
            tandas={tandas}
            onClose={cerrarModal}
          />
        )}
        {modal?.tipo === 'venta' && modalMalla && (modal.modo !== 'completar' || modalSenada) && (
          <VentaForm malla={modalMalla} modo={modal.modo} senada={modalSenada} onClose={cerrarModal} />
        )}
        {modal?.tipo === 'tanda' && (!modal.tandaId || modalTanda) && (
          <TandaForm
            tanda={modalTanda}
            nombreSugerido={`Tanda ${tandas.length + 1}`}
            onClose={cerrarModal}
            onCreada={() => {
              setSel(null)
              setTab('mallas')
            }}
          />
        )}

        <Toast toast={toast} onClose={cerrar} />
      </div>
    </StockContext.Provider>
  )
}
