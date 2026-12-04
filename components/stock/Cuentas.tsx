'use client'
import { ArrowRight, CircleCheck, Info, Pencil, TriangleAlert } from 'lucide-react'
import { SOCIOS, pesos, pesosConSigno, porcentaje, type TandaStats } from '@/lib/stock/shared'
import { Aviso, Boton, colorPlata, cx } from './ui'

function Fila({ label, valor, fuerte, className }: { label: string; valor: string; fuerte?: boolean; className?: string }) {
  return (
    <div className={cx('flex items-baseline justify-between gap-3 py-1.5', fuerte && 'font-semibold text-slate-900', className)}>
      <span className={fuerte ? '' : 'text-slate-600'}>{label}</span>
      <span className="tabular-nums">{valor}</span>
    </div>
  )
}

function Tarjeta({ titulo, accion, children }: { titulo: string; accion?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="font-semibold text-slate-900">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  )
}

export default function Cuentas({ stats: s, onEditar }: { stats: TandaStats; onEditar: () => void }) {
  const parte = Math.round(s.gananciaNeta / SOCIOS.length)
  const editar = (
    <Boton variante="fantasma" tam="sm" onClick={onEditar}>
      <Pencil size={13} /> Editar
    </Boton>
  )

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Resultado */}
      <Tarjeta titulo="Resultado de la tanda">
        <div className="rounded-xl bg-slate-50 px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Ganancia neta</p>
          <p className={cx('text-3xl font-bold tabular-nums mt-0.5', colorPlata(s.gananciaNeta))}>
            {pesosConSigno(s.gananciaNeta)}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            <span className={cx('font-semibold', colorPlata(s.gananciaNeta))}>{porcentaje(s.porcentaje)}</span> sobre el gasto
            total
          </p>
          {s.gananciaNeta < 0 && s.gastoTotal > 0 && (
            <p className="text-xs text-slate-500 mt-2">
              Faltan {pesos(-s.gananciaNeta)} en ventas para recuperar lo invertido.
            </p>
          )}
        </div>
        <div className="mt-3 text-sm divide-y divide-slate-100">
          <Fila label={s.senas > 0 ? 'Cobrado (ventas + señas)' : 'Cobrado en ventas'} valor={pesos(s.recaudado)} />
          {s.propias > 0 && (
            <Fila
              label={`+ ${s.propias === 1 ? 'La que se quedó un socio' : `Las ${s.propias} que se quedaron ustedes`} (al costo)`}
              valor={pesos(s.valorPropias)}
              className="text-amber-800"
            />
          )}
          <Fila label="− Gasto total (mallas + envío)" valor={pesos(s.gastoTotal)} />
          <Fila label="= Ganancia neta" valor={pesosConSigno(s.gananciaNeta)} fuerte />
          <Fila
            label={`Ganancia de lo vendido (venta − compra, ${s.vendidas} u.)`}
            valor={pesosConSigno(s.margenVendido)}
            className="text-xs"
          />
          {s.senas > 0 && (
            <Fila
              label={`+ Señas cobradas (${s.senadas} ${s.senadas === 1 ? 'malla señada' : 'mallas señadas'})`}
              valor={pesosConSigno(s.senas)}
              className="text-xs text-violet-700"
            />
          )}
          <Fila
            label={`Sin vender todavía (${s.unidades - s.vendidas - s.propias} u., al costo)`}
            valor={pesos(s.valorStock)}
            className="text-xs"
          />
        </div>
      </Tarjeta>

      {/* Control del gasto */}
      <Tarjeta titulo="Control del gasto" accion={editar}>
        <div className="text-sm divide-y divide-slate-100">
          <Fila label={`Costo de las mallas (${s.mallas} productos, ${s.unidades} u.)`} valor={pesos(s.costoMallas)} />
          <Fila label="+ Envío" valor={pesos(s.envio)} />
          <Fila label="= Mallas + envío" valor={pesos(s.calculado)} fuerte />
          <Fila label="Gasto total cargado" valor={s.gastoCargado ? pesos(s.gastoTotal) : 'sin cargar'} fuerte />
        </div>
        <div className="mt-3">
          {!s.gastoCargado ? (
            <Aviso tono="info" icono={<Info size={16} />}>
              Cargá el gasto total que pagaron (tocá Editar) para chequear que coincida con las mallas + el envío.
            </Aviso>
          ) : s.gastoCoincide ? (
            <Aviso tono="ok" icono={<CircleCheck size={16} />}>
              Coincide: las mallas + el envío suman exactamente lo que pagaron.
            </Aviso>
          ) : s.diferenciaGasto > 0 ? (
            <Aviso tono="alerta" icono={<TriangleAlert size={16} />}>
              <strong>No coincide.</strong> Pagaron {pesos(s.diferenciaGasto)} más de lo que suman las mallas + el envío. ¿Falta
              cargar alguna malla o algún costo está mal?
            </Aviso>
          ) : (
            <Aviso tono="alerta" icono={<TriangleAlert size={16} />}>
              <strong>No coincide.</strong> Las mallas + el envío suman {pesos(-s.diferenciaGasto)} más que lo que pagaron.
              Revisá los costos o el envío.
            </Aviso>
          )}
        </div>
      </Tarjeta>

      {/* Reparto */}
      <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3 mb-1">
          <h2 className="font-semibold text-slate-900">Reparto entre los {SOCIOS.length}</h2>
          {editar}
        </div>
        <p className="text-xs text-slate-500 mb-4">
          La ganancia se reparte en partes iguales: cada uno se lleva lo que puso{' '}
          {parte >= 0 ? `+ ${pesos(parte)}` : `− ${pesos(-parte)}`} (¼ de la ganancia neta, si cerraran hoy)
          {s.propias > 0 ? ', menos lo que costaron las mallas que se quedó.' : '.'}
        </p>

        {s.sumaAportes === 0 ? (
          <div className="mb-4">
            <Aviso tono="info" icono={<Info size={16} />}>
              Cargá cuánto puso cada uno (tocá Editar) para ver cuánto se lleva cada uno.
            </Aviso>
          </div>
        ) : (
          !s.aportesCoinciden && (
            <div className="mb-4">
              <Aviso tono="alerta" icono={<TriangleAlert size={16} />}>
                Lo que pusieron entre los 4 ({pesos(s.sumaAportes)}) no coincide con el gasto total ({pesos(s.gastoTotal)}).
                Hasta que coincida, las cuentas de abajo no cierran.
              </Aviso>
            </div>
          )
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {s.socios.map((p) => (
            <div key={p.nombre} className="rounded-2xl bg-slate-50 p-3.5">
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-600 text-sm font-bold text-white">
                  {p.nombre[0]}
                </span>
                <span className="font-semibold text-slate-900 truncate">{p.nombre}</span>
              </div>
              <dl className="text-xs space-y-1 tabular-nums">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Puso</dt>
                  <dd className="font-medium">{pesos(p.aporte)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Su parte</dt>
                  <dd className={cx('font-medium', colorPlata(p.parteGanancia))}>{pesosConSigno(p.parteGanancia)}</dd>
                </div>
                {p.descuento > 0 && (
                  <div className="flex justify-between gap-2 text-amber-800">
                    <dt>
                      Se quedó {p.propias} {p.propias === 1 ? 'malla' : 'mallas'}
                    </dt>
                    <dd className="font-medium">−{pesos(p.descuento)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2 border-t border-slate-200 pt-1 text-sm">
                  <dt className="text-slate-700 font-medium">Se lleva</dt>
                  <dd className={cx('font-bold', p.seLleva < 0 ? 'text-rose-600' : 'text-slate-900')}>{pesos(p.seLleva)}</dd>
                </div>
                <div className="flex justify-between gap-2 pt-1">
                  <dt className="text-slate-500">Vendió</dt>
                  <dd className="font-medium">
                    {p.vendidas} {p.vendidas === 1 ? 'malla' : 'mallas'}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Cobró</dt>
                  <dd className="font-medium">{pesos(p.cobrado)}</dd>
                </div>
              </dl>
              {s.vendidas + s.senadas + s.propias > 0 && (
                <p
                  className={cx(
                    'mt-2 rounded-lg px-2 py-1 text-center text-[11px] font-semibold',
                    Math.round(p.balance) < 0
                      ? 'bg-rose-100 text-rose-700'
                      : Math.round(p.balance) > 0
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-200 text-slate-600'
                  )}
                >
                  {Math.round(p.balance) < 0
                    ? `Tiene que pasar ${pesos(-p.balance)}`
                    : Math.round(p.balance) > 0
                      ? `Le tienen que dar ${pesos(p.balance)}`
                      : 'Está a mano'}
                </p>
              )}
            </div>
          ))}
        </div>

        {s.vendidas + s.senadas + s.propias > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-semibold text-slate-900">Para quedar a mano hoy</h3>
            <p className="text-xs text-slate-500 mb-2">
              Contando que cada uno tiene la plata de lo que vendió o señó y que cada uno se lleva lo que puso + su parte
              {s.propias > 0 && ' (al que se quedó alguna, menos lo que costó)'}.
            </p>
            {s.transferencias.length === 0 ? (
              <p className="text-sm text-slate-500">No hace falta pasarse plata.</p>
            ) : (
              <ul className="space-y-1.5">
                {s.transferencias.map((t, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-sm">
                    <span className="font-semibold">{t.de}</span>
                    <ArrowRight size={14} className="text-slate-400" />
                    <span className="font-semibold">{t.a}</span>
                    <span className="ml-auto font-bold tabular-nums">{pesos(t.monto)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
