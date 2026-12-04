'use client'
import { mallaStats, pesos, pesosConSigno, type Malla, type MallaStats, type Talle, type Venta } from '@/lib/stock/shared'
import { Miniatura, mediaDe } from './Media'
import { Boton, colorPlata, cx } from './ui'

export function EstadoBadge({ stats }: { stats: MallaStats }) {
  const { estado, vendidas, senadas, unidades } = stats
  let texto: string
  if (estado === 'vendida') texto = unidades > 1 ? `Vendidas (${unidades})` : 'Vendida'
  else if (estado === 'senada') texto = unidades > 1 ? `${senadas} señada${senadas > 1 ? 's' : ''}` : 'Señada'
  else if (estado === 'parcial')
    texto = [vendidas && `${vendidas} de ${unidades} vendidas`, senadas && `${senadas} señada${senadas > 1 ? 's' : ''}`]
      .filter(Boolean)
      .join(' · ')
  else if (estado === 'stock') texto = 'En stock'
  else texto = 'Sin talles'
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
        estado === 'vendida' && 'bg-emerald-100 text-emerald-700',
        estado === 'senada' && 'bg-violet-100 text-violet-700',
        estado === 'parcial' && 'bg-amber-100 text-amber-800',
        estado === 'stock' && 'bg-cyan-50 text-cyan-700',
        estado === 'sin-talles' && 'bg-slate-100 text-slate-500'
      )}
    >
      {texto}
    </span>
  )
}

/** "M" o "M · calza como L" */
export function TalleTexto({ talle }: { talle: Talle }) {
  return (
    <span className="block">
      <span className="font-semibold">{talle.talle}</span>
      {talle.calce !== 'normal' && (
        <span className="block text-amber-700 text-xs leading-tight whitespace-nowrap">
          Calza {talle.calce === 'grande' ? 'grande' : 'chico'}
          {talle.calzaComo && ` (como ${talle.calzaComo})`}
        </span>
      )}
    </span>
  )
}

export default function MallaCard({
  malla,
  onAbrir,
  onVender,
  onSenar,
  onCompletar,
}: {
  malla: Malla
  onAbrir: () => void
  onVender: () => void
  onSenar: () => void
  /** Completar la venta de una seña */
  onCompletar: (senada: Venta) => void
}) {
  const s = mallaStats(malla)
  const media = mediaDe(malla)
  const senadas = malla.ventas.filter((v) => v.estado === 'senada')

  return (
    <article
      className={cx(
        'group flex gap-3 rounded-2xl border bg-white p-3 transition-shadow hover:shadow-md',
        s.estado === 'vendida' ? 'border-slate-200/70' : 'border-slate-200'
      )}
    >
      <button type="button" onClick={onAbrir} className="relative shrink-0" aria-label={`Ver ${malla.nombre}`}>
        <Miniatura
          item={media[0]}
          lado={240}
          className={cx('w-24 h-24 sm:w-28 sm:h-28 rounded-xl', s.estado === 'vendida' && 'opacity-60 grayscale-[40%]')}
        />
        {media.length > 1 && (
          <span className="absolute bottom-1 right-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            +{media.length - 1}
          </span>
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col">
        <button type="button" onClick={onAbrir} className="text-left">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-slate-900 leading-snug line-clamp-2">{malla.nombre}</h3>
            <EstadoBadge stats={s} />
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1">
            {malla.talles.map((t) => {
              const q = s.porTalle[t.id]?.disponibles ?? 0
              return (
                <span
                  key={t.id}
                  className={cx(
                    'rounded-md border px-1.5 py-0.5 text-xs',
                    q === 0 ? 'border-slate-100 text-slate-300 line-through' : 'border-slate-200 text-slate-700'
                  )}
                  title={t.calce !== 'normal' ? `Calza más ${t.calce}` : undefined}
                >
                  <span className="font-semibold">{t.talle}</span>
                  {t.cantidad > 1 && <span className="text-slate-400"> ×{q}</span>}
                  {t.calce !== 'normal' && (
                    <span className="text-amber-600 font-semibold">
                      {' '}
                      {t.calce === 'grande' ? '↑' : '↓'}
                      {t.calzaComo}
                    </span>
                  )}
                </span>
              )
            })}
          </div>

          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Costo {pesos(malla.costo)}
            {s.unidades > 1 && ' c/u'}
            {s.vendidas + s.senadas > 0 && (
              <>
                {' · '}
                {s.vendidas > 0 ? `Cobrado ${pesos(s.recaudado)} ` : 'Ganancia '}
                <span className={cx('font-semibold', colorPlata(s.ganancia))}>
                  {s.vendidas > 0 ? `(${pesosConSigno(s.ganancia)})` : pesosConSigno(s.ganancia)}
                </span>
              </>
            )}
          </p>
          {senadas.length > 0 && (
            <p className="mt-0.5 text-xs text-violet-700 truncate">
              {senadas
                .map((v) => `Seña ${pesos(v.sena)}${v.cliente ? ` de ${v.cliente}` : ''} (talle ${v.talle})`)
                .join(' · ')}
            </p>
          )}
        </button>

        {(s.disponibles > 0 || senadas.length > 0) && (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
            {s.disponibles > 0 && (
              <>
                <Boton variante="venta" tam="sm" onClick={onVender}>
                  Vender
                </Boton>
                <Boton variante="sena" tam="sm" onClick={onSenar}>
                  Señar
                </Boton>
              </>
            )}
            {senadas.length > 0 && (
              <Boton
                variante="sena"
                tam="sm"
                onClick={() => (senadas.length === 1 ? onCompletar(senadas[0]) : onAbrir())}
              >
                Completar venta
              </Boton>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
