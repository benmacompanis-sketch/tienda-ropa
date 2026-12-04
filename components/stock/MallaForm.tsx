'use client'
import { useMemo, useRef, useState } from 'react'
import { ImagePlus, Loader2, Minus, Plus, Star, Trash2, TriangleAlert, X } from 'lucide-react'
import {
  CALCES,
  CALCE_LABEL,
  TALLES_COMUNES,
  mallaStats,
  pesos,
  sugerirCalzaComo,
  type Calce,
  type Malla,
  type Tanda,
} from '@/lib/stock/shared'
import { useStock } from './contexto'
import { Miniatura, Visor, mediaDe, type ItemMedia } from './Media'
import { subirArchivo, tipoDeArchivo } from './cloudinary'
import { Boton, Campo, DecimalInput, Modal, PesosInput, aNumero, cx, deNumero, inputCls, nuevoId } from './ui'

type TalleForm = {
  id: string
  talle: string
  cantidad: number
  calce: Calce
  calzaComo: string
  largo: string
  cintura: string
  botamanga: string
}

type Grupo = 'malla' | 'detalle'
type Subida = { id: string; grupo: Grupo; nombre: string; tipo: 'foto' | 'video'; pct: number }

function talleVacio(): TalleForm {
  return { id: nuevoId(), talle: '', cantidad: 1, calce: 'normal', calzaComo: '', largo: '', cintura: '', botamanga: '' }
}

/** Grilla de fotos y videos: ver, quitar, subir y (opcional) elegir portada. */
function Galeria({
  items,
  subidas,
  onSubir,
  onQuitar,
  onVer,
  onPortada,
  detalle = false,
}: {
  items: ItemMedia[]
  subidas: Subida[]
  onSubir: (files: FileList | null) => void
  onQuitar: (item: ItemMedia) => void
  onVer: (i: number) => void
  /** Si se pasa, cada foto tiene una ⭐ para usarla de portada (la primera es la portada) */
  onPortada?: (url: string) => void
  detalle?: boolean
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {items.map((item, i) => (
          <div key={item.url} className="relative aspect-square">
            <button type="button" onClick={() => onVer(i)} className="block w-full h-full">
              <Miniatura item={item} lado={200} className="w-full h-full rounded-xl" />
            </button>
            <button
              type="button"
              onClick={() => onQuitar(item)}
              className="absolute -top-1.5 -right-1.5 rounded-full bg-rose-500 text-white p-0.5 shadow"
              aria-label="Quitar"
            >
              <X size={14} />
            </button>
            {item.tipo === 'foto' && onPortada && (
              <button
                type="button"
                onClick={() => onPortada(item.url)}
                className={cx(
                  'absolute bottom-1 left-1 rounded-full p-1 shadow',
                  i === 0 ? 'bg-amber-400 text-white' : 'bg-white/90 text-slate-400 hover:text-amber-500'
                )}
                aria-label="Usar de portada"
              >
                <Star size={12} fill={i === 0 ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>
        ))}
        {subidas.map((s) => (
          <div
            key={s.id}
            className="aspect-square rounded-xl bg-slate-100 flex flex-col items-center justify-center text-slate-500 text-xs gap-1"
          >
            <Loader2 size={18} className="animate-spin" />
            {s.pct}%
          </div>
        ))}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className={cx(
            'aspect-square rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-colors',
            detalle
              ? 'border-orange-300 bg-white/60 text-orange-500 hover:border-orange-500 hover:text-orange-700'
              : 'border-slate-300 text-slate-400 hover:border-cyan-500 hover:text-cyan-600'
          )}
        >
          <ImagePlus size={20} />
          <span className="text-[11px] leading-tight text-center">{detalle ? 'Subir del detalle' : 'Subir'}</span>
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          onSubir(e.target.files)
          e.target.value = ''
        }}
      />
    </>
  )
}

export default function MallaForm({
  malla,
  tandaId,
  tandas,
  onClose,
}: {
  malla?: Malla
  tandaId: string
  tandas: Tanda[]
  onClose: () => void
}) {
  const { clave, mutar, avisar } = useStock()

  const [nombre, setNombre] = useState(malla?.nombre ?? '')
  const [costo, setCosto] = useState<number | null>(malla ? malla.costo : null)
  const [tanda, setTanda] = useState(malla?.tandaId ?? tandaId)
  const [fotos, setFotos] = useState<string[]>(malla?.fotos ?? [])
  const [videos, setVideos] = useState<string[]>(malla?.videos ?? [])
  const [notas, setNotas] = useState(malla?.notas ?? '')
  const [conDetalle, setConDetalle] = useState(malla?.conDetalle ?? false)
  const [detalleNota, setDetalleNota] = useState(malla?.detalleNota ?? '')
  const [detalleFotos, setDetalleFotos] = useState<string[]>(malla?.detalleFotos ?? [])
  const [detalleVideos, setDetalleVideos] = useState<string[]>(malla?.detalleVideos ?? [])
  const [talles, setTalles] = useState<TalleForm[]>(
    malla?.talles.length
      ? malla.talles.map((t) => ({
          ...t,
          largo: deNumero(t.largo),
          cintura: deNumero(t.cintura),
          botamanga: deNumero(t.botamanga),
        }))
      : [talleVacio()]
  )
  const [subidas, setSubidas] = useState<Subida[]>([])
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [visor, setVisor] = useState<{ items: ItemMedia[]; inicio: number } | null>(null)

  const vendidasPorTalle = useMemo(() => {
    if (!malla) return {} as Record<string, number>
    const s = mallaStats(malla).porTalle
    // Las señadas también ocupan stock: no se puede bajar la cantidad por debajo de vendidas + señadas
    return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.vendidas + v.senadas]))
  }, [malla])

  const media = mediaDe({ fotos, videos })
  const mediaDetalle = mediaDe({ fotos: detalleFotos, videos: detalleVideos })
  const unidades = talles.reduce((a, t) => a + t.cantidad, 0)

  const cambiarTalle = (id: string, cambios: Partial<TalleForm>) =>
    setTalles((ts) => ts.map((t) => (t.id === id ? { ...t, ...cambios } : t)))

  const setters = (grupo: Grupo, tipo: 'foto' | 'video') =>
    grupo === 'detalle' ? (tipo === 'video' ? setDetalleVideos : setDetalleFotos) : tipo === 'video' ? setVideos : setFotos

  const subir = (files: FileList | null, grupo: Grupo) => {
    if (!files?.length) return
    for (const file of Array.from(files)) {
      const id = nuevoId()
      setSubidas((s) => [...s, { id, grupo, nombre: file.name, tipo: tipoDeArchivo(file), pct: 0 }])
      subirArchivo(file, clave, (pct) => setSubidas((s) => s.map((x) => (x.id === id ? { ...x, pct } : x))))
        .then(({ url, tipo }) => setters(grupo, tipo)((l) => [...l, url]))
        .catch((e: Error) => avisar(e.message, 'error'))
        .finally(() => setSubidas((s) => s.filter((x) => x.id !== id)))
    }
  }

  const quitar = (grupo: Grupo) => (item: ItemMedia) => setters(grupo, item.tipo)((l) => l.filter((u) => u !== item.url))

  const hacerPortada = (url: string) => setFotos((f) => [url, ...f.filter((u) => u !== url)])

  const guardar = async () => {
    setError('')
    if (!nombre.trim()) return setError('Poné el nombre de la malla.')
    if (talles.length === 0) return setError('Agregá al menos un talle.')
    if (talles.some((t) => !t.talle.trim())) return setError('A cada talle ponele el nombre (ej: M).')
    if (subidas.length) return setError('Esperá a que terminen de subir los archivos.')
    if (conDetalle && !detalleNota.trim() && mediaDetalle.length === 0)
      return setError('Contá qué detalle tiene (o subí una foto del detalle).')
    for (const t of talles) {
      const v = vendidasPorTalle[t.id] ?? 0
      if (t.cantidad < v) return setError(`Del talle ${t.talle} ya hay ${v} vendidas o señadas, la cantidad no puede ser menor.`)
    }

    const body = {
      tandaId: tanda,
      nombre: nombre.trim(),
      costo: costo ?? 0,
      fotos,
      videos,
      notas,
      // Si se marcó "No", se borra lo que se haya cargado del detalle
      conDetalle,
      detalleNota: conDetalle ? detalleNota.trim() : '',
      detalleFotos: conDetalle ? detalleFotos : [],
      detalleVideos: conDetalle ? detalleVideos : [],
      talles: talles.map((t) => ({
        id: t.id,
        talle: t.talle.trim().toUpperCase(),
        cantidad: t.cantidad,
        calce: t.calce,
        calzaComo: t.calce === 'normal' ? '' : t.calzaComo.trim().toUpperCase(),
        largo: aNumero(t.largo),
        cintura: aNumero(t.cintura),
        botamanga: aNumero(t.botamanga),
      })),
    }
    setGuardando(true)
    const ok = malla
      ? await mutar(`/mallas/${malla.id}`, 'PATCH', body, 'Malla actualizada')
      : await mutar('/mallas', 'POST', body, 'Malla agregada')
    setGuardando(false)
    if (ok) onClose()
  }

  const borrar = async () => {
    if (!malla) return
    const extra = malla.ventas.length ? ` y sus ${malla.ventas.length} venta(s) cargadas` : ''
    if (!window.confirm(`¿Borrar "${malla.nombre}"${extra}? No se puede deshacer.`)) return
    setGuardando(true)
    const ok = await mutar(`/mallas/${malla.id}`, 'DELETE', undefined, 'Malla borrada')
    setGuardando(false)
    if (ok) onClose()
  }

  return (
    <Modal
      titulo={malla ? 'Editar malla' : 'Agregar malla'}
      onClose={onClose}
      ancho="sm:max-w-2xl"
      footer={
        <>
          {malla && (
            <Boton variante="peligro" onClick={borrar} disabled={guardando} aria-label="Borrar malla">
              <Trash2 size={16} />
            </Boton>
          )}
          <Boton variante="secundario" onClick={onClose} className="ml-auto">
            Cancelar
          </Boton>
          <Boton onClick={guardar} cargando={guardando}>
            {malla ? 'Guardar cambios' : 'Agregar malla'}
          </Boton>
        </>
      }
    >
      <div className="space-y-5">
        {error && <div className="rounded-xl bg-rose-50 text-rose-700 text-sm px-3.5 py-2.5">{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Campo label="Nombre del producto" className="sm:col-span-2">
            {(id) => (
              <input
                id={id}
                className={inputCls}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Malla lisa azul marino"
                autoFocus={!malla}
              />
            )}
          </Campo>
          <Campo label="Costo de compra" ayuda={unidades > 1 ? `Por unidad · total ${pesos((costo ?? 0) * unidades)}` : 'Lo que se pagó por la malla'}>
            {(id) => <PesosInput id={id} value={costo} onChange={setCosto} />}
          </Campo>
        </div>

        {tandas.length > 1 && (
          <Campo label="Tanda">
            {(id) => (
              <select id={id} className={inputCls} value={tanda} onChange={(e) => setTanda(e.target.value)}>
                {tandas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            )}
          </Campo>
        )}

        {/* Fotos y videos */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-slate-700">Fotos y videos</h3>
            {fotos.length > 1 && <span className="text-xs text-slate-400">La ⭐ es la portada</span>}
          </div>
          <Galeria
            items={media}
            subidas={subidas.filter((x) => x.grupo === 'malla')}
            onSubir={(files) => subir(files, 'malla')}
            onQuitar={quitar('malla')}
            onVer={(i) => setVisor({ items: media, inicio: i })}
            onPortada={fotos.length > 1 ? hacerPortada : undefined}
          />
        </section>

        {/* Detalle / falla */}
        <section
          className={cx(
            'rounded-2xl border p-3.5 transition-colors',
            conDetalle ? 'border-dashed border-orange-300 bg-orange-50' : 'border-slate-200'
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                <TriangleAlert size={15} className={conDetalle ? 'text-orange-600' : 'text-slate-400'} />
                ¿Tiene algún detalle?
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">Mancha, hilo suelto, costura floja… Se va a ver en otro color.</p>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label="¿Tiene algún detalle?">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={conDetalle === v}
                  onClick={() => setConDetalle(v)}
                  className={cx(
                    'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                    conDetalle === v
                      ? v
                        ? 'bg-orange-600 text-white shadow-sm'
                        : 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  )}
                >
                  {v ? 'Sí' : 'No'}
                </button>
              ))}
            </div>
          </div>

          {conDetalle && (
            <div className="mt-3 space-y-3">
              <Campo label="¿Qué tiene?">
                {(id) => (
                  <textarea
                    id={id}
                    className={cx(inputCls, 'bg-white')}
                    rows={2}
                    value={detalleNota}
                    onChange={(e) => setDetalleNota(e.target.value)}
                    placeholder="Ej: hilo suelto en la costura de atrás, manchita en la pierna izquierda"
                  />
                )}
              </Campo>
              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-700">Fotos y videos del detalle</span>
                <Galeria
                  items={mediaDetalle}
                  subidas={subidas.filter((x) => x.grupo === 'detalle')}
                  onSubir={(files) => subir(files, 'detalle')}
                  onQuitar={quitar('detalle')}
                  onVer={(i) => setVisor({ items: mediaDetalle, inicio: i })}
                  detalle
                />
              </div>
            </div>
          )}
        </section>

        {/* Talles */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-slate-700">
              Talles <span className="text-slate-400 font-normal">· {unidades} unidad{unidades === 1 ? '' : 'es'}</span>
            </h3>
            <Boton variante="fantasma" tam="sm" onClick={() => setTalles((ts) => [...ts, talleVacio()])}>
              <Plus size={14} /> Agregar talle
            </Boton>
          </div>

          <div className="space-y-3">
            {talles.map((t) => {
              const vendidas = vendidasPorTalle[t.id] ?? 0
              return (
                <div key={t.id} className="rounded-2xl border border-slate-200 p-3.5 space-y-3">
                  <div className="flex items-start gap-3">
                    <Campo label="Talle" className="w-24">
                      {(id) => (
                        <input
                          id={id}
                          className={cx(inputCls, 'uppercase')}
                          value={t.talle}
                          placeholder="M"
                          list="talles-comunes"
                          onChange={(e) => {
                            const talle = e.target.value
                            cambiarTalle(t.id, { talle, calzaComo: sugerirCalzaComo(talle, t.calce) || t.calzaComo })
                          }}
                        />
                      )}
                    </Campo>
                    <div>
                      <span className="block text-sm font-medium text-slate-700 mb-1">Cantidad</span>
                      <div className="flex h-[46px] sm:h-[42px] items-center rounded-xl border border-slate-300 overflow-hidden">
                        <button
                          type="button"
                          className="h-full px-3 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          disabled={t.cantidad <= Math.max(1, vendidas)}
                          onClick={() => cambiarTalle(t.id, { cantidad: t.cantidad - 1 })}
                          aria-label="Menos"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">{t.cantidad}</span>
                        <button
                          type="button"
                          className="h-full px-3 text-slate-500 hover:bg-slate-100"
                          onClick={() => cambiarTalle(t.id, { cantidad: t.cantidad + 1 })}
                          aria-label="Más"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="ml-auto flex h-[46px] sm:h-[42px] items-center gap-2 self-end">
                      {vendidas > 0 && (
                        <span className="text-xs text-emerald-600 font-medium">
                          {vendidas} vendida{vendidas > 1 ? 's' : ''}/señada{vendidas > 1 ? 's' : ''}
                        </span>
                      )}
                      {talles.length > 1 && vendidas === 0 && (
                        <button
                          type="button"
                          onClick={() => setTalles((ts) => ts.filter((x) => x.id !== t.id))}
                          className="p-1 text-slate-400 hover:text-rose-500"
                          aria-label="Quitar talle"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-slate-700 mb-1">¿Cómo calza?</span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                      {CALCES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => cambiarTalle(t.id, { calce: c, calzaComo: sugerirCalzaComo(t.talle, c) })}
                          className={cx(
                            'rounded-lg py-1.5 text-xs font-medium transition-colors',
                            t.calce === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                          )}
                        >
                          {c === 'chico' ? 'Más chico' : c === 'grande' ? 'Más grande' : 'Normal'}
                        </button>
                      ))}
                    </div>
                    {t.calce !== 'normal' && (
                      <div className="flex items-center gap-2 mt-2 text-sm text-slate-600">
                        <span>
                          Dice {t.talle.toUpperCase() || '—'} pero calza como
                        </span>
                        <input
                          className={cx(inputCls, 'max-w-20 py-1.5 uppercase')}
                          value={t.calzaComo}
                          placeholder="?"
                          list="talles-comunes"
                          onChange={(e) => cambiarTalle(t.id, { calzaComo: e.target.value })}
                          aria-label="Calza como"
                        />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <Campo label={<span className="text-xs">Largo</span>}>
                      {(id) => <DecimalInput id={id} value={t.largo} onChange={(v) => cambiarTalle(t.id, { largo: v })} sufijo="cm" />}
                    </Campo>
                    <Campo label={<span className="text-xs">Cintura</span>}>
                      {(id) => (
                        <DecimalInput id={id} value={t.cintura} onChange={(v) => cambiarTalle(t.id, { cintura: v })} sufijo="cm" />
                      )}
                    </Campo>
                    <Campo label={<span className="text-xs">Botamanga</span>}>
                      {(id) => (
                        <DecimalInput id={id} value={t.botamanga} onChange={(v) => cambiarTalle(t.id, { botamanga: v })} sufijo="cm" />
                      )}
                    </Campo>
                  </div>
                </div>
              )
            })}
          </div>
          <datalist id="talles-comunes">
            {TALLES_COMUNES.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <p className="text-xs text-slate-400 mt-2">{CALCE_LABEL.grande}: ej. dice M pero le queda bien a uno que usa L.</p>
        </section>

        <Campo label={<>Notas <span className="text-slate-400 font-normal">(opcional)</span></>}>
          {(id) => (
            <textarea
              id={id}
              className={inputCls}
              rows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Tela, detalles, a quién se la reservaron…"
            />
          )}
        </Campo>
      </div>

      {visor && <Visor items={visor.items} inicio={visor.inicio} onClose={() => setVisor(null)} />}
    </Modal>
  )
}
