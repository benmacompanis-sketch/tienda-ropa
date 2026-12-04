import { prisma } from '@/lib/prisma'
import { ErrorStock, leerBody, mallaSchema, responder } from '@/lib/stock/server'

export async function PATCH(request: Request, ctx: RouteContext<'/api/stock/mallas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    const data = await leerBody(request, mallaSchema)

    const actual = await prisma.stockMalla.findUnique({ where: { id }, include: { ventas: true } })
    if (!actual) throw new ErrorStock('Esa malla ya no existe (¿la borró alguien?)', 404)
    const tanda = await prisma.stockTanda.findUnique({ where: { id: data.tandaId }, select: { id: true } })
    if (!tanda) throw new ErrorStock('Esa tanda ya no existe', 404)

    // No dejar sacar talles ni bajar cantidades por debajo de lo que ya se vendió
    for (const t of new Set(actual.ventas.map((v) => v.talleId))) {
      const vendidas = actual.ventas.filter((v) => v.talleId === t).length
      const nuevo = data.talles.find((x) => x.id === t)
      const nombre = actual.ventas.find((v) => v.talleId === t)?.talle ?? ''
      if (!nuevo) {
        throw new ErrorStock(`El talle ${nombre} tiene ventas o señas cargadas. Borralas antes de sacarlo.`)
      }
      if (nuevo.cantidad < vendidas) {
        throw new ErrorStock(`Del talle ${nuevo.talle} ya hay ${vendidas} vendidas o señadas: la cantidad no puede ser menor.`)
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.stockMalla.update({ where: { id }, data })
      // Si renombraron un talle, actualizar el nombre en sus ventas
      for (const t of data.talles) {
        await tx.stockVenta.updateMany({
          where: { mallaId: id, talleId: t.id, NOT: { talle: t.talle } },
          data: { talle: t.talle },
        })
      }
    })
  })
}

export async function DELETE(request: Request, ctx: RouteContext<'/api/stock/mallas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    await prisma.stockMalla.deleteMany({ where: { id } })
  })
}
