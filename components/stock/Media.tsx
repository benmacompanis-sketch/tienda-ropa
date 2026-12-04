'use client'
/* eslint-disable @next/next/no-img-element -- las fotos ya vienen optimizadas por Cloudinary */
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Play, Shirt, X } from 'lucide-react'
import { cx } from './ui'
import { urlFoto, urlFotoGrande, urlPortadaVideo, urlVideoCompatible, type TipoMedia } from './cloudinary'

export type ItemMedia = { url: string; tipo: TipoMedia }

export function mediaDe(m: { fotos: string[]; videos: string[] }): ItemMedia[] {
  return [...m.fotos.map((url) => ({ url, tipo: 'foto' as const })), ...m.videos.map((url) => ({ url, tipo: 'video' as const }))]
}

export function Miniatura({
  item,
  lado = 400,
  className,
}: {
  item: ItemMedia | undefined
  lado?: number
  className?: string
}) {
  if (!item) {
    return (
      <div className={cx('flex items-center justify-center bg-slate-100 text-slate-300', className)}>
        <Shirt size={28} />
      </div>
    )
  }
  return (
    <div className={cx('relative bg-slate-100 overflow-hidden', className)}>
      <img
        src={item.tipo === 'video' ? urlPortadaVideo(item.url, lado) : urlFoto(item.url, lado)}
        alt=""
        loading="lazy"
        className="absolute inset-0 w-full h-full object-cover"
      />
      {item.tipo === 'video' && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-black/55 p-1.5 text-white">
            <Play size={14} fill="currentColor" />
          </span>
        </span>
      )}
    </div>
  )
}

/** Visor a pantalla completa de fotos y videos. */
export function Visor({ items, inicio, onClose }: { items: ItemMedia[]; inicio: number; onClose: () => void }) {
  const [i, setI] = useState(inicio)
  const item = items[i]

  useEffect(() => {
    // En captura y frenando la propagación, para que Escape no cierre también el modal de abajo
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      e.stopPropagation()
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setI((x) => Math.min(items.length - 1, x + 1))
      if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [items.length, onClose])

  if (!item) return null
  return (
    <div className="fixed inset-0 z-[60] bg-black/95 flex flex-col" role="dialog" aria-modal="true">
      <div className="flex items-center justify-between px-4 py-3 text-white/80 text-sm">
        <span>
          {i + 1} / {items.length}
        </span>
        <button type="button" onClick={onClose} className="p-2 -mr-2 rounded-full hover:bg-white/10" aria-label="Cerrar">
          <X size={22} />
        </button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center px-2 pb-6 relative">
        {item.tipo === 'video' ? (
          <video key={item.url} controls playsInline autoPlay className="max-h-full max-w-full rounded-lg">
            <source src={urlVideoCompatible(item.url)} type="video/mp4" />
            <source src={item.url} />
          </video>
        ) : (
          <img key={item.url} src={urlFotoGrande(item.url)} alt="" className="max-h-full max-w-full object-contain rounded-lg" />
        )}
        {i > 0 && (
          <button
            type="button"
            onClick={() => setI(i - 1)}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Anterior"
          >
            <ChevronLeft size={24} />
          </button>
        )}
        {i < items.length - 1 && (
          <button
            type="button"
            onClick={() => setI(i + 1)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Siguiente"
          >
            <ChevronRight size={24} />
          </button>
        )}
      </div>
    </div>
  )
}
