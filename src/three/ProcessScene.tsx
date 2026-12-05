import { Suspense, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment } from '@react-three/drei'
import { SHAPES, type Config } from '../catalog'
import { useConfig, useRevealed } from '../state'
import { Mate, PrewarmTextures } from './Mate'
import { useAdaptiveDpr } from './AdaptiveDpr'
import { useInView } from './useInView'

/** Cámara que viaja del mate entero (pasos 1 y 2) a la virola (pasos 3 y 4) */
function CameraRig({ step, virolaY }: { step: number; virolaY: number }) {
  const look = useRef(new THREE.Vector3(0, 1.3, 0))
  const [pos] = useState(() => new THREE.Vector3())
  const [tgt] = useState(() => new THREE.Vector3())
  useFrame(({ camera, size }, dt) => {
    const narrow = size.width / size.height < 0.9
    const close = step >= 2
    const tight = step === 3
    if (close) pos.set(0, virolaY + 0.55, (tight ? 3.6 : 4.6) * (narrow ? 1.25 : 1))
    else pos.set(0, 2.5, narrow ? 10.4 : 8.6)
    if (close) tgt.set(0, virolaY - 0.05, 0)
    else tgt.set(0, 1.3, 0)
    const k = 1 - Math.exp(-dt * 3.2)
    camera.position.lerp(pos, k)
    look.current.lerp(tgt, k)
    camera.lookAt(look.current)
  })
  return null
}

/**
 * Un solo mate para los cuatro pasos del proceso:
 * 1 calabaza sola, 2 con su forro, 3 primer plano de la virola, 4 el láser graba el nombre.
 */
export function ProcessScene({ step, nonce, label }: { step: number; nonce: number; label: string }) {
  const config = useConfig()
  const revealed = useRevealed()
  const [dpr, perf] = useAdaptiveDpr()
  const [intro] = useState(() => ({ current: 1 }))
  const box = useRef<HTMLDivElement>(null)
  const inView = useInView(box)
  const s = SHAPES[config.shape]
  const virolaY = s.pts[s.pts.length - 1][1] - 0.07 + s.vh / 2

  const shown = useMemo<Config>(() => {
    const dressed = config.material === 'calabaza' ? 'cueroMarron' : config.material
    if (step === 0) return { ...config, material: 'calabaza', name: '' }
    if (step === 3) return { ...config, material: dressed }
    return { ...config, material: dressed, name: '' }
  }, [config, step])

  return (
    <div ref={box} className="size-full">
      <Canvas
        frameloop={inView ? 'always' : 'never'}
        dpr={dpr}
        camera={{ fov: 30, near: 0.1, far: 40, position: [0, 2.5, 8.6] }}
        gl={{ antialias: true, alpha: true }}
        aria-label={label}
      >
        <CameraRig step={step} virolaY={virolaY} />
        {perf}
        <Suspense fallback={null}>
          <Environment files="/tex/studio_small_09_512.hdr" />
          <directionalLight position={[3, 7, 4]} intensity={1.4} />
          <Mate config={shown} engraveNonce={nonce} intro={intro} pointerTilt={false} />
          <ContactShadows position={[0, 0.001, 0]} opacity={0.4} scale={7} blur={2.6} far={3} resolution={256} color="#1E2A1F" />
        </Suspense>
        {/* El forro del paso 2 sube a la GPU antes de llegar, no en medio del scroll */}
        {revealed && (
          <Suspense fallback={null}>
            <PrewarmTextures material={config.material === 'calabaza' ? 'cueroMarron' : config.material} />
          </Suspense>
        )}
      </Canvas>
    </div>
  )
}
