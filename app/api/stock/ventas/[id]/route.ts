import { prisma } from '@/lib/prisma'
import { ErrorStock, completarSchema, leerBody, parsearFecha, responder } from '@/lib/stock/server'

// Completar la venta de una malla señada (pagaron el resto)
export async function PATCH(request: Request, ctx: RouteContext<'/api/stock/ventas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    const data = await leerBody(request, completarSchema)

    await prisma.$transaction(async (tx) => {
      const sena = await tx.stockVenta.findUnique({ where: { id }, include: { malla: true } })
      if (!sena) throw new ErrorStock('Esa seña ya no existe (¿la cancelaron?)', 404)
      if (sena.estado !== 'senada') throw new ErrorStock('Esa malla ya figura como vendida')
      if (data.precio < sena.sena) throw new ErrorStock('El precio total no puede ser menor que la seña')

      if (data.costo !== undefined && data.costo !== sena.malla.costo) {
        await tx.stockMalla.update({ where: { id: sena.mallaId }, data: { costo: data.costo } })
      }
      await tx.stockVenta.update({
        where: { id },
        data: { estado: 'vendida', vendedor: data.vendedor, precio: data.precio, fecha: parsearFecha(data.fecha) },
      })
    })
  })
}

// Borrar una venta o cancelar una seña: la unidad vuelve al stock
export async function DELETE(request: Request, ctx: RouteContext<'/api/stock/ventas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    await prisma.stockVenta.deleteMany({ where: { id } })
  })
}
