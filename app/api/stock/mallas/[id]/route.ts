import { prisma } from '@/lib/prisma'
import { ErrorStock, leerBody, mallaSchema, normalizarDetalles, responder } from '@/lib/stock/server'

export async function PATCH(request: Request, ctx: RouteContext<'/api/stock/mallas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    const data = await leerBody(request, mallaSchema)

    const actual = await prisma.stockMalla.findUnique({ where: { id }, include: { ventas: true } })
    if (!actual) throw new ErrorStock('Esa malla ya no existe (¿la borró alguien?)', 404)
    const tanda = await prisma.stockTanda.findUnique({ where: { id: data.tandaId }, select: { id: true } })
    if (!tanda) throw new ErrorStock('Esa tanda ya no existe', 404)

    // No dejar sacar talles ni bajar cantidades por debajo de lo que ya se vendió
    const detallesAntes = new Set(normalizarDetalles(actual.detalles).map((d) => d.id))
    for (const t of new Set(actual.ventas.map((v) => v.talleId))) {
      const delTalle = actual.ventas.filter((v) => v.talleId === t)
      const nuevo = data.talles.find((x) => x.id === t)
      const nombre = delTalle[0]?.talle ?? ''
      if (!nuevo) {
        throw new ErrorStock(`El talle ${nombre} tiene ventas o señas cargadas. Borralas antes de sacarlo.`)
      }
      if (nuevo.cantidad < delTalle.length) {
        throw new ErrorStock(`Del talle ${nuevo.talle} ya hay ${delTalle.length} vendidas o señadas: la cantidad no puede ser menor.`)
      }
      // Una unidad con detalle vendida/señada no se puede sacar ni pasar a otro talle
      const dets = data.detalles.filter((d) => d.talleId === t)
      const ids = new Set(dets.map((d) => d.id))
      if (delTalle.some((v) => v.detalleId && detallesAntes.has(v.detalleId) && !ids.has(v.detalleId))) {
        throw new ErrorStock(`La unidad con detalle del talle ${nuevo.talle} ya está vendida o señada: no la podés sacar.`)
      }
      const ocupadasSin = delTalle.filter((v) => !v.detalleId || !ids.has(v.detalleId)).length
      if (ocupadasSin > nuevo.cantidad - dets.length) {
        throw new ErrorStock(
          `Del talle ${nuevo.talle} ya ${ocupadasSin === 1 ? 'hay 1 vendida o señada' : `hay ${ocupadasSin} vendidas o señadas`} sin detalle: con ${nuevo.cantidad} en total, ` +
            `pueden tener detalle como mucho ${Math.max(0, nuevo.cantidad - ocupadasSin)}.`
        )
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
