import { redirect } from 'next/navigation'
import { getSession } from '@/lib/session'
import { getClave } from '@/lib/stock/server'
import LinkStock from './LinkStock'

export default async function AdminStockPage() {
  const session = await getSession()
  if (!session) redirect('/admin/login')

  const clave = await getClave()

  return (
    <div className="p-8 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-900">Stock de mallas</h1>
      <p className="text-gray-500 text-sm mt-1 mb-6">
        Controlador de stock, ventas y ganancias por tanda. Cualquiera que tenga este link puede ver y modificar los
        datos, sin usuario ni contraseña: pasáselo solo a los chicos.
      </p>
      <LinkStock claveInicial={clave} />
    </div>
  )
}
