import { getSession } from '@/lib/session'
import { regenerarClave } from '@/lib/stock/server'

// Solo el admin logueado puede generar un link nuevo (el anterior deja de andar).
export async function POST() {
  const session = await getSession()
  if (!session) return Response.json({ error: 'No autorizado' }, { status: 401 })
  const clave = await regenerarClave()
  return Response.json({ clave })
}
