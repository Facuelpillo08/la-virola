import { Suspense, useEffect, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, PresentationControls } from '@react-three/drei'
import { useConfig, useEngraveNonce } from '../state'
import { useAdaptiveDpr } from './AdaptiveDpr'
import { Mate } from './Mate'
import { useInView } from './useInView'

function CameraRig() {
  const { camera, size } = useThree()
  useEffect(() => {
    const narrow = size.width / size.height < 0.8
    camera.position.set(0, 2.5, narrow ? 10.4 : 8.6)
    camera.lookAt(0, 1.3, 0)
    camera.updateProjectionMatrix()
  }, [camera, size])
  return null
}

/**
 * El mate del diseñador: refleja la configuración en vivo, se gira arrastrando
 * y vuelve al frente al soltar (así el láser siempre graba de cara a la cámara).
 */
export function ConfigScene() {
  const config = useConfig()
  const engraveNonce = useEngraveNonce()
  const [dpr, perf] = useAdaptiveDpr()
  const [intro] = useState(() => ({ current: 1 }))
  const box = useRef<HTMLDivElement>(null)
  const inView = useInView(box)

  return (
    <div ref={box} className="size-full cursor-grab active:cursor-grabbing">
      <Canvas
        frameloop={inView ? 'always' : 'never'}
        dpr={dpr}
        camera={{ fov: 30, near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true }}
        aria-label="Vista previa en 3D de tu mate. Arrastrá para girarlo."
      >
        <CameraRig />
        {perf}
        <Suspense fallback={null}>
          <Environment files="/tex/studio_small_09_512.hdr" />
          <directionalLight position={[3, 7, 4]} intensity={1.5} />
          <PresentationControls
            global={false}
            cursor={false}
            snap
            speed={1.4}
            polar={[-0.15, 0.25]}
            azimuth={[-Math.PI, Math.PI]}
          >
            <Mate config={config} engraveNonce={engraveNonce} intro={intro} pointerTilt={false} />
          </PresentationControls>
          <ContactShadows position={[0, 0.001, 0]} opacity={0.4} scale={7} blur={2.6} far={3} resolution={256} color="#1E2A1F" />
        </Suspense>
      </Canvas>
    </div>
  )
}
