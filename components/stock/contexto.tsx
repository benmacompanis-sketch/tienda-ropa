'use client'
import { createContext, useCallback, useContext } from 'react'
import { copiarTexto } from './ui'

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

export async function copiarConAviso(texto: string, avisar: StockCtx['avisar'], ok = 'Copiado: pegalo en el chat') {
  if (await copiarTexto(texto)) avisar(ok)
  else avisar('No se pudo copiar. Probá de nuevo.', 'error')
}

/** Copia un texto y avisa (ej. las medidas para pegar en el chat con el cliente). */
export function useCopiar() {
  const { avisar } = useStock()
  return useCallback((texto: string, ok?: string) => copiarConAviso(texto, avisar, ok), [avisar])
}
