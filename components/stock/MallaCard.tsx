'use client'
import { Copy, TriangleAlert } from 'lucide-react'
import {
  gruposDe,
  mallaStats,
  pesos,
  pesosConSigno,
  textoMedidas,
  type GrupoUnidades,
  type Malla,
  type MallaStats,
  type Talle,
  type Venta,
} from '@/lib/stock/shared'
import { useCopiar } from './contexto'
import { Miniatura, mediaDe } from './Media'
import { Boton, colorPlata, cx } from './ui'

export function EstadoBadge({ stats }: { stats: MallaStats }) {
  const { estado, vendidas, senadas, propias, propiasDe, unidades } = stats
  // "Se la quedó Bruno" / "2 se quedaron"
  const quedadas =
    propias === 0
      ? ''
      : propias === 1
        ? `${unidades > 1 ? '1 ' : ''}se la quedó ${propiasDe[0]}`
        : new Set(propiasDe).size === 1
          ? `${propias} se quedó ${propiasDe[0]}`
          : `${propias} se quedaron ustedes`
  let texto: string
  if (estado === 'vendida')
    texto = propias === 0 ? (unidades > 1 ? `Vendidas (${unidades})` : 'Vendida') : vendidas === 0 ? quedadas : 'Agotada'
  else if (estado === 'senada') texto = unidades > 1 ? `${senadas} señada${senadas > 1 ? 's' : ''}` : 'Señada'
  else if (estado === 'parcial')
    texto = [vendidas && `${vendidas} de ${unidades} vendidas`, senadas && `${senadas} señada${senadas > 1 ? 's' : ''}`, quedadas]
      .filter(Boolean)
      .join(' · ')
  else if (estado === 'stock') texto = 'En stock'
  else texto = 'Sin talles'
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
        estado === 'vendida' && (vendidas === 0 && propias > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'),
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

/** Etiqueta naranja de "con detalle" */
export function DetalleBadge({ texto = 'Con detalle', className }: { texto?: string; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-200/80 px-2 py-0.5 text-[11px] font-semibold text-orange-900',
        className
      )}
    >
      <TriangleAlert size={11} /> {texto}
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

/** Un chip por grupo de unidades: "M ×2" las sanas, "M ⚠" cada una con detalle (en naranja). */
export function ChipUnidades({ g, conCalce, resaltar }: { g: GrupoUnidades; conCalce: boolean; resaltar?: boolean }) {
  const t = g.talle
  const agotado = g.disponibles === 0
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-md border px-1.5 py-0.5 text-xs',
        agotado
          ? 'border-slate-100 text-slate-300 line-through'
          : g.detalle
            ? 'border-dashed border-orange-400 bg-orange-100 text-orange-900'
            : 'border-slate-200 bg-white text-slate-700',
        resaltar && !agotado && 'ring-2 ring-cyan-500/60'
      )}
      title={g.detalle ? `Con detalle: ${g.detalle.nota}` : t.calce !== 'normal' ? `Calza más ${t.calce}` : undefined}
    >
      <span className="font-semibold">{t.talle}</span>
      {g.detalle ? (
        <TriangleAlert size={11} className="ml-0.5" aria-label="con detalle" />
      ) : (
        g.total > 1 && <span className={agotado ? '' : 'text-slate-400'}>&nbsp;×{g.disponibles}</span>
      )}
      {conCalce && t.calce !== 'normal' && (
        <span className={cx('font-semibold', !agotado && 'text-amber-600')}>
          &nbsp;{t.calce === 'grande' ? '↑' : '↓'}
          {t.calzaComo}
        </span>
      )}
    </span>
  )
}

export default function MallaCard({
  malla,
  talleFiltro,
  onAbrir,
  onVender,
  onSenar,
  onCompletar,
}: {
  malla: Malla
  /** Talle elegido en el filtro (se resalta) */
  talleFiltro?: string | null
  onAbrir: () => void
  onVender: () => void
  onSenar: () => void
  /** Completar la venta de una seña */
  onCompletar: (senada: Venta) => void
}) {
  const copiar = useCopiar()
  const s = mallaStats(malla)
  const media = mediaDe(malla)
  const portada = media[0] ?? malla.detalles.map(mediaDe).flat()[0]
  const senadas = malla.ventas.filter((v) => v.estado === 'senada')
  const grupos = gruposDe(malla).filter((g) => g.total > 0)
  const detallesLibres = grupos.filter((g) => g.detalle && g.disponibles > 0)
  // Si todo lo que queda tiene detalle, la tarjeta entera va en el color "feo"
  const soloConDetalle = s.disponibles > 0 && s.disponibles === s.detallesDisponibles

  return (
    <article
      className={cx(
        'group flex gap-3 rounded-2xl border p-3 transition-shadow hover:shadow-md',
        soloConDetalle
          ? 'border-dashed border-orange-300 bg-orange-50'
          : s.estado === 'vendida'
            ? 'border-slate-200/70 bg-white'
            : 'border-slate-200 bg-white'
      )}
    >
      <button type="button" onClick={onAbrir} className="relative shrink-0" aria-label={`Ver ${malla.nombre}`}>
        <Miniatura
          item={portada}
          lado={240}
          className={cx(
            'w-24 h-24 sm:w-28 sm:h-28 rounded-xl',
            s.estado === 'vendida' && 'opacity-60 grayscale-[40%]',
            soloConDetalle && 'sepia-[.45] saturate-[.7]'
          )}
        />
        {soloConDetalle && (
          <span className="absolute left-1 top-1 rounded-md bg-orange-600 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
            Detalle
          </span>
        )}
        {media.length > 1 && (
          <span className="absolute bottom-1 right-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
            +{media.length - 1}
          </span>
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col">
        <button type="button" onClick={onAbrir} className="text-left">
          <div className="flex items-start justify-between gap-2">
            <h3 className={cx('font-semibold leading-snug line-clamp-2', soloConDetalle ? 'text-orange-950' : 'text-slate-900')}>
              {malla.nombre}
            </h3>
            <EstadoBadge stats={s} />
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1">
            {grupos.map((g, i) => (
              <ChipUnidades
                key={g.key}
                g={g}
                conCalce={grupos.findIndex((x) => x.talle.id === g.talle.id) === i}
                resaltar={!!talleFiltro && g.talle.talle === talleFiltro}
              />
            ))}
          </div>

          {/* Qué tiene cada una con detalle que sigue disponible */}
          {detallesLibres.slice(0, 2).map((g) => (
            <p key={g.key} className="mt-1 flex items-center gap-1 text-xs font-medium text-orange-800">
              <TriangleAlert size={12} className="shrink-0" />
              <span className="truncate">
                {g.talle.talle}: {g.detalle!.nota || 'tiene un detalle'}
              </span>
            </p>
          ))}
          {detallesLibres.length > 2 && (
            <p className="mt-0.5 text-xs text-orange-700">y {detallesLibres.length - 2} más con detalle</p>
          )}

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

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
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
            <Boton variante="sena" tam="sm" onClick={() => (senadas.length === 1 ? onCompletar(senadas[0]) : onAbrir())}>
              Completar venta
            </Boton>
          )}
          {malla.talles.length > 0 && (
            <Boton
              variante="fantasma"
              tam="sm"
              onClick={() => copiar(textoMedidas(malla, { talle: talleFiltro }), 'Medidas copiadas: pegalas en el chat')}
              aria-label="Copiar medidas para el cliente"
              title="Copiar medidas para mandarle al cliente"
            >
              <Copy size={14} /> Medidas
            </Boton>
          )}
        </div>
      </div>
    </article>
  )
}
