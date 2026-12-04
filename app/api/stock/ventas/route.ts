import { prisma } from '@/lib/prisma'
import { ErrorStock, leerBody, normalizarDetalles, parsearFecha, responder, talleSchema, ventaSchema } from '@/lib/stock/server'

// Registra una venta, una seña (reserva la unidad hasta que se complete o se cancele) o una que se queda un socio.
export async function POST(request: Request) {
  return responder(request, async () => {
    const data = await leerBody(request, ventaSchema)

    await prisma.$transaction(async (tx) => {
      const malla = await tx.stockMalla.findUnique({ where: { id: data.mallaId }, include: { ventas: true } })
      if (!malla) throw new ErrorStock('Esa malla ya no existe (¿la borró alguien?)', 404)

      const talles = talleSchema.array().safeParse(malla.talles)
      const talle = talles.success ? talles.data.find((t) => t.id === data.talleId) : undefined
      if (!talle) throw new ErrorStock('Ese talle ya no existe en la malla')

      // Las señadas también ocupan stock
      const delTalle = malla.ventas.filter((v) => v.talleId === talle.id)
      if (delTalle.length >= talle.cantidad) {
        throw new ErrorStock(`No queda stock del talle ${talle.talle} (¿la vendió o señó alguien recién?)`)
      }

      // Cada unidad con detalle es única; las sin detalle son las que sobran del talle
      const detalles = normalizarDetalles(malla.detalles).filter((d) => d.talleId === talle.id)
      if (data.detalleId) {
        if (!detalles.some((d) => d.id === data.detalleId)) throw new ErrorStock('Esa unidad con detalle ya no existe')
        if (delTalle.some((v) => v.detalleId === data.detalleId)) {
          throw new ErrorStock('Esa unidad con detalle ya está vendida o señada')
        }
      } else {
        const ids = new Set(detalles.map((d) => d.id))
        const ocupadasSin = delTalle.filter((v) => !v.detalleId || !ids.has(v.detalleId)).length
        if (ocupadasSin >= talle.cantidad - detalles.length) {
          throw new ErrorStock(`Del talle ${talle.talle} solo quedan unidades con detalle: elegí cuál.`)
        }
      }

      if (data.costo !== undefined && data.costo !== malla.costo) {
        await tx.stockMalla.update({ where: { id: malla.id }, data: { costo: data.costo } })
      }

      const base = {
        mallaId: malla.id,
        talleId: talle.id,
        talle: talle.talle,
        detalleId: data.detalleId,
        fecha: parsearFecha(data.fecha),
      }
      if (data.tipo === 'venta') {
        await tx.stockVenta.create({
          data: { ...base, estado: 'vendida', vendedor: data.vendedor, precio: data.precio },
        })
      } else if (data.tipo === 'propia') {
        // Queda registrada al costo (las cuentas usan siempre el costo actual de la malla)
        const costo = data.costo ?? malla.costo
        if (!(costo > 0)) throw new ErrorStock('Poné cuánto costó la malla, así se le descuenta a quien se la queda')
        await tx.stockVenta.create({
          data: { ...base, estado: 'propia', vendedor: data.socio, precio: costo },
        })
      } else {
        if (data.precio && data.precio < data.sena) {
          throw new ErrorStock('El precio acordado no puede ser menor que la seña')
        }
        await tx.stockVenta.create({
          data: {
            ...base,
            estado: 'senada',
            vendedor: data.senaPor,
            senaPor: data.senaPor,
            sena: data.sena,
            precio: data.precio ?? 0,
            cliente: data.cliente,
          },
        })
      }
    })
  })
}
