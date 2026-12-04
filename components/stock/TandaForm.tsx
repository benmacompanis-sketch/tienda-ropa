'use client'
import { useState } from 'react'
import { CircleCheck, Trash2, TriangleAlert } from 'lucide-react'
import { SOCIOS, aportesVacios, diaAR, pesos, tandaStats, type Socio, type Tanda } from '@/lib/stock/shared'
import { useStock } from './contexto'
import { Aviso, Boton, Campo, Modal, PesosInput, inputCls } from './ui'

export default function TandaForm({
  tanda,
  nombreSugerido,
  onClose,
  onCreada,
}: {
  tanda?: Tanda
  nombreSugerido?: string
  onClose: () => void
  onCreada?: () => void
}) {
  const { mutar } = useStock()
  const [nombre, setNombre] = useState(tanda?.nombre ?? nombreSugerido ?? '')
  const [fechaInicio, setFechaInicio] = useState(tanda ? diaAR(tanda.fechaInicio) : diaAR())
  const [gastoTotal, setGastoTotal] = useState<number | null>(tanda?.gastoTotal || null)
  const [envio, setEnvio] = useState<number | null>(tanda?.envio || null)
  const [aportes, setAportes] = useState<Record<Socio, number | null>>(() => {
    const a = tanda?.aportes ?? aportesVacios()
    return Object.fromEntries(SOCIOS.map((s) => [s, a[s] || null])) as Record<Socio, number | null>
  })
  const [notas, setNotas] = useState(tanda?.notas ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const aportesNum = Object.fromEntries(SOCIOS.map((s) => [s, aportes[s] ?? 0])) as Record<Socio, number>
  const preview = tandaStats({
    id: tanda?.id ?? '',
    nombre,
    notas,
    fechaInicio: '',
    createdAt: '',
    mallas: tanda?.mallas ?? [],
    envio: envio ?? 0,
    gastoTotal: gastoTotal ?? 0,
    aportes: aportesNum,
  })

  const dividirEnCuatro = () => {
    const base = Math.floor(preview.gastoTotal / SOCIOS.length)
    const resto = Math.round(preview.gastoTotal - base * SOCIOS.length)
    setAportes(Object.fromEntries(SOCIOS.map((s, i) => [s, base + (i < resto ? 1 : 0)])) as Record<Socio, number>)
  }

  const guardar = async () => {
    setError('')
    if (!nombre.trim()) return setError('Ponele un nombre a la tanda.')
    if (!fechaInicio) return setError('Poné cuándo arrancó la tanda.')
    const body = { nombre: nombre.trim(), fechaInicio, gastoTotal: gastoTotal ?? 0, envio: envio ?? 0, aportes: aportesNum, notas }
    setGuardando(true)
    const ok = tanda
      ? await mutar(`/tandas/${tanda.id}`, 'PATCH', body, 'Tanda actualizada')
      : await mutar('/tandas', 'POST', body, 'Tanda creada')
    setGuardando(false)
    if (ok) {
      if (!tanda) onCreada?.()
      onClose()
    }
  }

  const borrar = async () => {
    if (!tanda) return
    const n = tanda.mallas.length
    if (!window.confirm(`¿Borrar "${tanda.nombre}"${n ? ` con sus ${n} malla(s) y todas sus ventas` : ''}? No se puede deshacer.`)) return
    setGuardando(true)
    const ok = await mutar(`/tandas/${tanda.id}`, 'DELETE', undefined, 'Tanda borrada')
    setGuardando(false)
    if (ok) onClose()
  }

  return (
    <Modal
      titulo={tanda ? `Datos de ${tanda.nombre}` : 'Nueva tanda'}
      onClose={onClose}
      footer={
        <>
          {tanda && (
            <Boton variante="peligro" onClick={borrar} disabled={guardando} aria-label="Borrar tanda">
              <Trash2 size={16} />
            </Boton>
          )}
          <Boton variante="secundario" onClick={onClose} className="ml-auto">
            Cancelar
          </Boton>
          <Boton onClick={guardar} cargando={guardando}>
            {tanda ? 'Guardar' : 'Crear tanda'}
          </Boton>
        </>
      }
    >
      <div className="space-y-5">
        {error && <div className="rounded-xl bg-rose-50 text-rose-700 text-sm px-3.5 py-2.5">{error}</div>}

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Nombre">
            {(id) => <input id={id} className={inputCls} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tanda 2" />}
          </Campo>
          <Campo label="¿Cuándo arrancó?" ayuda="Para medir cuánto tardan en venderse">
            {(id) => (
              <input
                id={id}
                type="date"
                className={inputCls}
                value={fechaInicio}
                max={diaAR()}
                onChange={(e) => setFechaInicio(e.target.value)}
              />
            )}
          </Campo>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Campo label="Gasto total" ayuda="Lo que pagaron en total, con envío">
            {(id) => <PesosInput id={id} value={gastoTotal} onChange={setGastoTotal} />}
          </Campo>
          <Campo label="Envío">{(id) => <PesosInput id={id} value={envio} onChange={setEnvio} />}</Campo>
        </div>

        {tanda && (
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm space-y-1 tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Mallas cargadas ({preview.unidades} u.)</span>
              <span>{pesos(preview.costoMallas)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>+ Envío</span>
              <span>{pesos(preview.envio)}</span>
            </div>
            <div className="flex justify-between font-semibold text-slate-900 border-t border-slate-200 pt-1">
              <span>= Suma</span>
              <span>{pesos(preview.calculado)}</span>
            </div>
            {gastoTotal ? (
              preview.gastoCoincide ? (
                <p className="flex items-center gap-1.5 text-emerald-700 pt-1">
                  <CircleCheck size={15} /> Coincide con el gasto total
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-amber-700 pt-1">
                  <TriangleAlert size={15} /> Diferencia de {pesos(Math.abs(preview.diferenciaGasto))} con el gasto total
                </p>
              )
            ) : null}
          </div>
        )}

        <section>
          <div className="flex items-end justify-between mb-2">
            <div>
              <h3 className="text-sm font-medium text-slate-700">¿Cuánto puso cada uno?</h3>
              <p className="text-xs text-slate-500">Para saber cuánto se lleva cada uno al final.</p>
            </div>
            {preview.gastoTotal > 0 && (
              <Boton variante="fantasma" tam="sm" onClick={dividirEnCuatro}>
                Dividir en 4
              </Boton>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {SOCIOS.map((s) => (
              <Campo key={s} label={s}>
                {(id) => <PesosInput id={id} value={aportes[s]} onChange={(v) => setAportes((a) => ({ ...a, [s]: v }))} />}
              </Campo>
            ))}
          </div>
          <div className="mt-3">
            {preview.sumaAportes === 0 ? null : preview.aportesCoinciden ? (
              <Aviso tono="ok" icono={<CircleCheck size={16} />}>
                Entre los 4 pusieron {pesos(preview.sumaAportes)}, igual al gasto total.
              </Aviso>
            ) : (
              <Aviso tono="alerta" icono={<TriangleAlert size={16} />}>
                Entre los 4 pusieron {pesos(preview.sumaAportes)} y el gasto total es {pesos(preview.gastoTotal)} (
                {preview.sumaAportes > preview.gastoTotal ? 'sobran' : 'faltan'}{' '}
                {pesos(Math.abs(preview.sumaAportes - preview.gastoTotal))}).
              </Aviso>
            )}
          </div>
        </section>

        <Campo label={<>Notas <span className="text-slate-400 font-normal">(opcional)</span></>}>
          {(id) => (
            <textarea
              id={id}
              className={inputCls}
              rows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Proveedor, fecha de compra, link del pedido…"
            />
          )}
        </Campo>
      </div>
    </Modal>
  )
}
