import { useRef, useState } from 'react'
import { PerformanceMonitor } from '@react-three/drei'

export const MAX_DPR = 1.5

/**
 * Resolución de la escena: la de siempre ([1, 1.5]) y, solo si el equipo no llega a ~40 cuadros por
 * segundo de forma sostenida (≈2,5 s seguidos), baja a 1. Si vuelve a pasar una segunda vez, se
 * queda en 1 (para no cambiar de tamaño a cada rato). En equipos que andan bien no cambia nada.
 */
export function useAdaptiveDpr() {
  const [max, setMax] = useState(MAX_DPR)
  const declines = useRef(0)
  const monitor = (
    <PerformanceMonitor
      onDecline={() => { declines.current++; setMax(1) }}
      onIncline={() => { if (declines.current < 2) setMax(MAX_DPR) }}
    />
  )
  return [[1, max] as [number, number], monitor] as const
}
