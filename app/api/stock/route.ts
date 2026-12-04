import { chequearAcceso, getStockData } from '@/lib/stock/server'

export async function GET(request: Request) {
  const denegado = await chequearAcceso(request)
  if (denegado) return denegado
  return Response.json(await getStockData())
}
