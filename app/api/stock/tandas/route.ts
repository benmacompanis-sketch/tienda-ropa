import { prisma } from '@/lib/prisma'
import { leerBody, responder, tandaSchema } from '@/lib/stock/server'

export async function POST(request: Request) {
  return responder(request, async () => {
    const data = await leerBody(request, tandaSchema)
    await prisma.stockTanda.create({ data })
  })
}
