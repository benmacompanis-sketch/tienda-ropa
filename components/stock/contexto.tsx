'use client'
import { createContext, useContext } from 'react'

export type StockCtx = {
  clave: string
  /** Llama a la API; si sale bien actualiza todo y devuelve true. Si falla muestra el error. */
  mutar: (path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown, ok?: string) => Promise<boolean>
  avisar: (texto: string, tipo?: 'ok' | 'error') => void
}

export const StockContext = createContext<StockCtx | null>(null)

export function useStock(): StockCtx {
  const c = useContext(StockContext)
  if (!c) throw new Error('useStock fuera de StockContext')
  return c
}
