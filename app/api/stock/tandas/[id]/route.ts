import { prisma } from '@/lib/prisma'
import { ErrorStock, leerBody, responder, tandaSchema } from '@/lib/stock/server'

export async function PATCH(request: Request, ctx: RouteContext<'/api/stock/tandas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    const data = await leerBody(request, tandaSchema)
    const existe = await prisma.stockTanda.findUnique({ where: { id }, select: { id: true } })
    if (!existe) throw new ErrorStock('Esa tanda ya no existe', 404)
    await prisma.stockTanda.update({ where: { id }, data })
  })
}

export async function DELETE(request: Request, ctx: RouteContext<'/api/stock/tandas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    await prisma.stockTanda.deleteMany({ where: { id } })
  })
}
