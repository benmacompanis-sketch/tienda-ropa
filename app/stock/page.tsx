import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Stock de mallas',
  robots: { index: false, follow: false },
}

export default function StockSinClave() {
  return (
    <main className="min-h-dvh flex items-center justify-center bg-slate-50 px-6 text-center">
      <div className="max-w-sm">
        <p className="text-4xl mb-3">🩳</p>
        <h1 className="text-lg font-semibold text-slate-900">Falta el link completo</h1>
        <p className="text-sm text-slate-500 mt-1">
          El controlador de stock se abre con un link privado. Pedíselo a los chicos o sacalo del panel de admin.
        </p>
      </div>
    </main>
  )
}
