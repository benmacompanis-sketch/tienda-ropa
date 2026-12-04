'use client'
import { mallaStats, pesos, pesosConSigno, type Malla, type MallaStats, type Talle } from '@/lib/stock/shared'
import { Miniatura, mediaDe } from './Media'
import { Boton, colorPlata, cx } from './ui'

export function EstadoBadge({ stats }: { stats: MallaStats }) {
  const { estado, vendidas, unidades } = stats
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
        estado === 'vendida' && 'bg-emerald-100 text-emerald-700',
        estado === 'parcial' && 'bg-amber-100 text-amber-800',
        estado === 'stock' && 'bg-cyan-50 text-cyan-700',
        estado === 'sin-talles' && 'bg-slate-100 text-slate-500'
      )}
    >
      {estado === 'vendida'
        ? unidades > 1
          ? `Vendidas (${unidades})`
          : 'Vendida'
        : estado === 'parcial'
          ? `${vendidas} de ${unidades} vendidas`
          : estado === 'stock'
            ? 'En stock'
            : 'Sin talles'}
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
}: {
  malla: Malla
  onAbrir: () => void
  onVender: () => void
}) {
  const s = mallaStats(malla)
  const media = mediaDe(malla)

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
            {s.vendidas > 0 && (
              <>
                {' · '}Vendido {pesos(s.recaudado)}{' '}
                <span className={cx('font-semibold', colorPlata(s.ganancia))}>({pesosConSigno(s.ganancia)})</span>
              </>
            )}
          </p>
        </button>

        {s.disponibles > 0 && (
          <div className="mt-auto pt-2">
            <Boton variante="venta" tam="sm" onClick={onVender}>
              Vender
            </Boton>
          </div>
        )}
      </div>
    </article>
  )
}
