import { prisma } from '@/lib/prisma'
import { responder } from '@/lib/stock/server'

export async function DELETE(request: Request, ctx: RouteContext<'/api/stock/ventas/[id]'>) {
  return responder(request, async () => {
    const { id } = await ctx.params
    await prisma.stockVenta.deleteMany({ where: { id } })
  })
}
