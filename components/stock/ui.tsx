'use client'
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react'
import { Loader2, X } from 'lucide-react'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function nuevoId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Math.random().toString(36).slice(2) + Date.now().toString(36)
}

// ─── Modal ───────────────────────────────────────────────────────────────────

export function Modal({
  titulo,
  subtitulo,
  onClose,
  children,
  footer,
  ancho = 'sm:max-w-lg',
  cerrarAlTocarFuera = false,
}: {
  titulo: ReactNode
  subtitulo?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  ancho?: string
  cerrarAlTocarFuera?: boolean
}) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] sm:p-4"
      onClick={cerrarAlTocarFuera ? onClose : undefined}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cx(
          'bg-white w-full max-h-[94dvh] rounded-t-3xl sm:rounded-3xl flex flex-col shadow-2xl animate-[subir_.18s_ease-out]',
          ancho
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">{titulo}</h2>
            {subtitulo && <p className="text-xs text-slate-500 mt-0.5">{subtitulo}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </header>
        <div className="overflow-y-auto overscroll-contain px-5 py-4 flex-1">{children}</div>
        {footer && (
          <footer className="px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-100 flex gap-2">
            {footer}
          </footer>
        )}
      </div>
    </div>
  )
}

// ─── Botones ─────────────────────────────────────────────────────────────────

type BotonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: 'primario' | 'secundario' | 'peligro' | 'fantasma' | 'venta' | 'sena'
  tam?: 'sm' | 'md'
  cargando?: boolean
}

export function Boton({ variante = 'primario', tam = 'md', cargando, className, children, disabled, ...rest }: BotonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || cargando}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        tam === 'sm' ? 'text-xs px-3 py-1.5' : 'text-sm px-4 py-2.5',
        variante === 'primario' && 'bg-cyan-600 text-white hover:bg-cyan-700 active:bg-cyan-800',
        variante === 'venta' && 'bg-emerald-600 text-white hover:bg-emerald-700 active:bg-emerald-800',
        variante === 'secundario' && 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50',
        variante === 'peligro' && 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
        variante === 'sena' && 'bg-white text-violet-700 border border-violet-200 hover:bg-violet-50',
        variante === 'fantasma' && 'text-slate-500 hover:text-slate-800 hover:bg-slate-100',
        className
      )}
    >
      {cargando && <Loader2 size={tam === 'sm' ? 12 : 16} className="animate-spin" />}
      {children}
    </button>
  )
}

// ─── Campos ──────────────────────────────────────────────────────────────────

export function Campo({
  label,
  ayuda,
  children,
  className,
}: {
  label: ReactNode
  ayuda?: ReactNode
  children: (id: string) => ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">
        {label}
      </label>
      {children(id)}
      {ayuda && <p className="text-xs text-slate-500 mt-1">{ayuda}</p>}
    </div>
  )
}

export const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent'

const milesFmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })

/** Input de pesos: muestra "12.500" mientras escribís y guarda 12500. */
export function PesosInput({
  id,
  value,
  onChange,
  placeholder = '0',
  autoFocus,
}: {
  id?: string
  value: number | null
  onChange: (v: number | null) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">$</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        className={cx(inputCls, 'pl-7 tabular-nums')}
        placeholder={placeholder}
        value={value === null ? '' : milesFmt.format(value)}
        onChange={(e) => {
          const digitos = e.target.value.replace(/\D/g, '').slice(0, 12)
          onChange(digitos === '' ? null : Number(digitos))
        }}
      />
    </div>
  )
}

/** Input con decimales (acepta coma o punto). Guarda el texto tal cual; se convierte al guardar. */
export function DecimalInput({
  id,
  value,
  onChange,
  placeholder,
  sufijo,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  sufijo?: string
}) {
  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={cx(inputCls, 'tabular-nums', sufijo && 'pr-9')}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, '').slice(0, 7))}
      />
      {sufijo && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none">
          {sufijo}
        </span>
      )}
    </div>
  )
}

export function aNumero(s: string): number | null {
  const t = s.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export function deNumero(n: number | null): string {
  return n === null ? '' : String(n).replace('.', ',')
}

// ─── Chips y avisos ──────────────────────────────────────────────────────────

export function Chip({
  activo,
  onClick,
  children,
  className,
  tono = 'normal',
}: {
  activo?: boolean
  onClick?: () => void
  children: ReactNode
  className?: string
  /** "detalle": naranja, para lo que tiene algún detalle */
  tono?: 'normal' | 'detalle'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={cx(
        'shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium border transition-colors',
        tono === 'detalle'
          ? activo
            ? 'bg-orange-600 text-white border-orange-600'
            : 'bg-white text-orange-800 border-dashed border-orange-300 hover:border-orange-500'
          : activo
            ? 'bg-slate-900 text-white border-slate-900'
            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900',
        className
      )}
    >
      {children}
    </button>
  )
}

export function Aviso({
  tono,
  icono,
  children,
}: {
  tono: 'ok' | 'alerta' | 'info'
  icono?: ReactNode
  children: ReactNode
}) {
  return (
    <div
      className={cx(
        'flex gap-2.5 rounded-xl px-3.5 py-3 text-sm',
        tono === 'ok' && 'bg-emerald-50 text-emerald-800',
        tono === 'alerta' && 'bg-amber-50 text-amber-900',
        tono === 'info' && 'bg-slate-100 text-slate-700'
      )}
    >
      {icono && <span className="shrink-0 mt-0.5">{icono}</span>}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export function colorPlata(n: number) {
  if (Math.round(n) > 0) return 'text-emerald-600'
  if (Math.round(n) < 0) return 'text-rose-600'
  return 'text-slate-500'
}

// ─── Toast ───────────────────────────────────────────────────────────────────

export type ToastMsg = { id: number; texto: string; tipo: 'ok' | 'error' }

export function useToast() {
  const [toast, setToast] = useState<ToastMsg | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.tipo === 'error' ? 5000 : 2800)
    return () => clearTimeout(t)
  }, [toast])
  const avisar = useCallback(
    (texto: string, tipo: ToastMsg['tipo'] = 'ok') => setToast({ id: Date.now(), texto, tipo }),
    []
  )
  const cerrar = useCallback(() => setToast(null), [])
  return { toast, avisar, cerrar }
}

export function Toast({ toast, onClose }: { toast: ToastMsg | null; onClose: () => void }) {
  if (!toast) return null
  return (
    <div className="fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 pointer-events-none">
      <div
        key={toast.id}
        onClick={onClose}
        className={cx(
          'pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-medium shadow-lg animate-[subir_.18s_ease-out]',
          toast.tipo === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
        )}
        role="status"
      >
        {toast.texto}
      </div>
    </div>
  )
}

/** Copia al portapapeles (con plan B para navegadores viejos o sin https). */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = texto
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
