'use client'
import { useState, useSyncExternalStore } from 'react'
import { Check, Copy, ExternalLink, RefreshCw } from 'lucide-react'

const sinSuscripcion = () => () => {}

export default function LinkStock({ claveInicial }: { claveInicial: string }) {
  const [clave, setClave] = useState(claveInicial)
  const [copiado, setCopiado] = useState(false)
  const [cargando, setCargando] = useState(false)
  const origen = useSyncExternalStore(sinSuscripcion, () => window.location.origin, () => '')
  const link = `${origen}/stock/${clave}`

  const copiar = async () => {
    await navigator.clipboard.writeText(link)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const regenerar = async () => {
    if (!window.confirm('¿Generar un link nuevo? El link actual deja de funcionar para todos.')) return
    setCargando(true)
    try {
      const res = await fetch('/api/stock/clave', { method: 'POST' })
      const json = await res.json()
      if (res.ok) setClave(json.clave)
      else alert(json.error ?? 'No se pudo generar el link')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Link para compartir</label>
        <div className="flex gap-2">
          <input
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            className="flex-1 min-w-0 border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono text-gray-700 bg-gray-50"
          />
          <button
            onClick={copiar}
            className="flex items-center gap-1.5 bg-rose-500 hover:bg-rose-600 text-white px-4 py-2 rounded-lg text-sm font-medium"
          >
            {copiado ? <Check size={16} /> : <Copy size={16} />}
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        <a
          href={`/stock/${clave}`}
          target="_blank"
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-gray-700 border border-gray-300 hover:bg-gray-50"
        >
          <ExternalLink size={16} /> Abrir controlador
        </a>
        <button
          onClick={regenerar}
          disabled={cargando}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-gray-700 border border-gray-300 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={16} className={cargando ? 'animate-spin' : ''} /> Generar link nuevo
        </button>
      </div>
      <p className="text-xs text-gray-400">
        Si el link se filtra a alguien que no corresponde, generá uno nuevo y pasáselo de nuevo a los chicos.
      </p>
    </div>
  )
}
