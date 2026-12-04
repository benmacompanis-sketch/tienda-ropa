import { prisma } from '@/lib/prisma'
import { ErrorStock, leerBody, parsearFecha, responder, talleSchema, ventaSchema } from '@/lib/stock/server'

// Registra una venta o una seña (la seña reserva la unidad hasta que se complete o se cancele).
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
      const ocupadas = malla.ventas.filter((v) => v.talleId === talle.id).length
      if (ocupadas >= talle.cantidad) {
        throw new ErrorStock(`No queda stock del talle ${talle.talle} (¿la vendió o señó alguien recién?)`)
      }

      if (data.costo !== undefined && data.costo !== malla.costo) {
        await tx.stockMalla.update({ where: { id: malla.id }, data: { costo: data.costo } })
      }

      const base = { mallaId: malla.id, talleId: talle.id, talle: talle.talle, fecha: parsearFecha(data.fecha) }
      if (data.tipo === 'venta') {
        await tx.stockVenta.create({
          data: { ...base, estado: 'vendida', vendedor: data.vendedor, precio: data.precio },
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
