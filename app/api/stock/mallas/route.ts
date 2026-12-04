import { prisma } from '@/lib/prisma'
import { ErrorStock, leerBody, mallaSchema, responder } from '@/lib/stock/server'

export async function POST(request: Request) {
  return responder(request, async () => {
    const data = await leerBody(request, mallaSchema)
    const tanda = await prisma.stockTanda.findUnique({ where: { id: data.tandaId }, select: { id: true } })
    if (!tanda) throw new ErrorStock('Esa tanda ya no existe', 404)
    await prisma.stockMalla.create({ data })
  })
}
