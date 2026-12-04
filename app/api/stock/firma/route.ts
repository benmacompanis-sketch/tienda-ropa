import { v2 as cloudinary } from 'cloudinary'
import { chequearAcceso } from '@/lib/stock/server'

// Firma para que el navegador suba fotos/videos directo a Cloudinary
// (los videos son muy pesados para pasar por una función de Vercel).
export async function POST(request: Request) {
  const denegado = await chequearAcceso(request)
  if (denegado) return denegado

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const apiSecret = process.env.CLOUDINARY_API_SECRET
  if (!cloudName || !apiKey || !apiSecret) {
    return Response.json({ error: 'Falta configurar Cloudinary para subir archivos.' }, { status: 500 })
  }

  const timestamp = Math.round(Date.now() / 1000)
  const folder = 'tienda-ropa/stock-mallas'
  const signature = cloudinary.utils.api_sign_request({ timestamp, folder }, apiSecret)
  return Response.json({ cloudName, apiKey, timestamp, folder, signature })
}
