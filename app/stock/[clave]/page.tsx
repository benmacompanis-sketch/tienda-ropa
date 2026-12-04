import type { Metadata, Viewport } from 'next'
import StockApp from '@/components/stock/StockApp'
import { claveValida, getStockData } from '@/lib/stock/server'

export const metadata: Metadata = {
  title: 'Stock de mallas',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#0891b2',
}

export default async function StockPage({ params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params

  if (!(await claveValida(clave))) {
    return (
      <main className="min-h-dvh flex items-center justify-center bg-slate-50 px-6 text-center">
        <div className="max-w-sm">
          <p className="text-4xl mb-3">🔒</p>
          <h1 className="text-lg font-semibold text-slate-900">Este link no anda</h1>
          <p className="text-sm text-slate-500 mt-1">
            Puede que lo hayan cambiado. Pedile el link nuevo a quien maneja el panel de admin.
          </p>
        </div>
      </main>
    )
  }

  return <StockApp clave={clave} inicial={await getStockData()} />
}
