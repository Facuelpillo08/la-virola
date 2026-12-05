import type { ReactNode } from 'react'
import { create } from 'zustand'
import { DEFAULT_CONFIG, type Config } from './catalog'

type Store = {
  config: Config
  setConfig: (patch: Partial<Config>) => void
  /** Cambia cada vez que hay que (re)grabar el nombre con el láser */
  engraveNonce: number
  engrave: () => void
  /** El cargador terminó y la página ya se ve */
  revealed: boolean
  setRevealed: (v: boolean) => void
}

/**
 * Store global con selectores: cada componente se suscribe solo a lo que usa,
 * así escribir el nombre no vuelve a renderizar toda la página.
 */
export const useAppStore = create<Store>()((set) => ({
  config: DEFAULT_CONFIG,
  setConfig: (patch) => set((s) => ({ config: { ...s.config, ...patch } })),
  engraveNonce: 0,
  engrave: () => set((s) => ({ engraveNonce: s.engraveNonce + 1 })),
  revealed: false,
  setRevealed: (v) => set({ revealed: v }),
}))

/** Las acciones no cambian nunca: se pueden usar sin suscribirse a nada */
const { setConfig, engrave, setRevealed } = useAppStore.getState()
export const actions = { setConfig, engrave, setRevealed } as const

/** Se mantiene por compatibilidad: el store ya no necesita proveedor */
export function StoreProvider({ children }: { children: ReactNode }) {
  return <>{children}</>
}

/** Todo el store (se re-renderiza con cualquier cambio). Preferí los hooks de abajo. */
export function useStore() {
  return useAppStore()
}

/** Toda la configuración del mate */
export const useConfig = () => useAppStore((s) => s.config)
/** Un solo campo de la configuración (p. ej. useConfigField('name')) */
export const useConfigField = <K extends keyof Config>(k: K) => useAppStore((s) => s.config[k])
/** setConfig, engrave y setRevealed; no provoca renders */
export const useActions = () => actions
export const useRevealed = () => useAppStore((s) => s.revealed)
export const useEngraveNonce = () => useAppStore((s) => s.engraveNonce)
/** Lee la configuración actual sin suscribirse (para handlers) */
export const getConfig = () => useAppStore.getState().config
