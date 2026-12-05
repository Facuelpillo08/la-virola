import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment } from '@react-three/drei'
import { useConfig, useEngraveNonce } from '../state'
import { useAdaptiveDpr } from './AdaptiveDpr'
import { Mate } from './Mate'
import { useInView } from './useInView'
import { Leaves } from './Leaves'

function CameraRig() {
  const { camera, size } = useThree()
  useEffect(() => {
    const narrow = size.width / size.height < 0.9
    camera.position.set(0, narrow ? 2.2 : 2.4, narrow ? 20 : 11.8)
    camera.lookAt(0, narrow ? 0.75 : 0.86, 0)
    camera.updateProjectionMatrix()
  }, [camera, size])
  return null
}

export function HeroScene({ intro }: { intro: { current: number } }) {
  const box = useRef<HTMLDivElement>(null)
  const inView = useInView(box)
  const config = useConfig()
  const engraveNonce = useEngraveNonce()
  const [dpr, perf] = useAdaptiveDpr()
  const isPhone = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches

  return (
    <div ref={box} className="size-full">
    <Canvas
      frameloop={inView ? 'always' : 'never'}
      dpr={dpr}
      camera={{ fov: 30, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true }}
      aria-label="Mate en 3D con el nombre grabado en la virola"
    >
      <CameraRig />
      {perf}
      <Suspense fallback={null}>
        <Environment files="/tex/studio_small_09_512.hdr" />
        <directionalLight position={[3, 7, 4]} intensity={1.5} />
        <Mate config={config} engraveNonce={engraveNonce} intro={intro} />
        <ContactShadows position={[0, 0.001, 0]} opacity={0.38} scale={7} blur={2.6} far={3} resolution={256} color="#1E2A1F" />
        <Leaves intro={intro} count={isPhone ? 40 : 90} />
      </Suspense>
    </Canvas>
    </div>
  )
}
