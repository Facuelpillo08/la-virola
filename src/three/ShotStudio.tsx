import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { FONTS } from '../catalog'
import { Mate } from './Mate'
import { completeShot, nextShot, takeShot, useShotQueue, type ShotRequest } from './shots'
import { useAppStore } from '../state'
import { calm, whenCalm } from './idle'

const SIZE = 640

// Pasar la foto a WebP en el hilo principal (toBlob) tardaba ~70 ms por foto y trababa el giro del hero:
// se copia el cuadro a un ImageBitmap (copia en la GPU) y lo comprime un worker.
let worker: Worker | null = null
let seq = 0
const waiting = new Map<number, (b: Blob | null) => void>()
/**
 * Copia el cuadro (`taken`, enseguida: ya se puede dibujar la foto siguiente) y lo comprime aparte (`blob`).
 */
function encodeWebp(canvas: HTMLCanvasElement): { taken: Promise<void>; blob: Promise<Blob | null> } {
  const viaToBlob = () => new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.9))
  if (typeof OffscreenCanvas === 'undefined') { const blob = viaToBlob(); return { taken: blob.then(() => {}), blob } }
  if (!worker) {
    const src = `onmessage = async (e) => {
      const { id, bmp } = e.data
      try {
        const c = new OffscreenCanvas(bmp.width, bmp.height)
        c.getContext('2d').drawImage(bmp, 0, 0); bmp.close()
        postMessage({ id, b: await c.convertToBlob({ type: 'image/webp', quality: 0.9 }) })
      } catch { postMessage({ id, b: null }) }
    }`
    worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))
    worker.onmessage = (e: MessageEvent<{ id: number; b: Blob | null }>) => {
      waiting.get(e.data.id)?.(e.data.b)
      waiting.delete(e.data.id)
    }
  }
  const w = worker
  const bmp = createImageBitmap(canvas)
  return {
    taken: bmp.then(() => {}, () => {}),
    blob: bmp.then(
      (b) => new Promise((r) => { const id = ++seq; waiting.set(id, r); w.postMessage({ id, bmp: b }, [b]) }),
      viaToBlob,
    ),
  }
}

/**
 * Encuadra según la vista y, cuando el usuario no está scrolleando, compila los shaders que falten
 * (en paralelo, sin frenar la página), dibuja dos cuadros y saca la imagen.
 */
function Snap({ req }: { req: ShotRequest }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const advance = useThree((s) => s.advance)
  const { nodes } = useGLTF('/models/mate.glb', '/draco/') as unknown as { nodes: Record<string, THREE.Object3D> }

  useEffect(() => {
    const m = nodes[`Shape_${req.config.shape}`].userData as { vBase: number; vh: number }
    const vy = m.vBase + m.vh / 2
    if (req.view === 'macro') {
      // De muy cerca y apenas de costado, para que la luz rasante marque la veta y la costura
      const body = nodes[`Body_${req.config.shape}`] as THREE.Mesh
      body.geometry.computeBoundingBox()
      const r = body.geometry.boundingBox!.max.x
      const ty = m.vBase - 0.3
      camera.position.set(0.42, ty + 0.3, r + 1.05)
      camera.lookAt(0, ty, 0)
    } else if (req.view === 'close') {
      camera.position.set(0, vy + 0.45, 3.3)
      camera.lookAt(0, vy - 0.12, 0)
    } else {
      camera.position.set(0, 2.5, 9.2)
      camera.lookAt(0, 1.5, 0)
    }
    camera.updateProjectionMatrix()

    const sig = { cancelled: false }
    ;(async () => {
      // La letra del grabado tiene que estar cargada (las fotos quedan guardadas entre visitas);
      // el Mate la redibuja solo cuando termina de bajar
      if (req.config.name.trim()) {
        const f = FONTS[req.config.font]
        try { await document.fonts.load(`${f.weight} 40px ${f.css}`) } catch { /* se usa la de respaldo */ }
        await new Promise((r) => setTimeout(r, 0))
      }
      // Con el cargador tapando todo no hay scroll que cuidar: se va directo
      const loading = !useAppStore.getState().revealed
      if (sig.cancelled || (!loading && !(await calm(sig)))) return
      // Con KHR_parallel_shader_compile la compilación corre fuera del hilo principal
      try { await gl.compileAsync(scene, camera) } catch { /* se compila al dibujar */ }
      if (sig.cancelled || (!loading && !(await calm(sig, { quiet: 200, maxWait: 1500 })))) return
      // Dos cuadros (sombra de contacto, texturas en la GPU); el último queda en el buffer
      const t = performance.now()
      advance(t)
      advance(t + 16)
      const { taken, blob } = encodeWebp(gl.domElement)
      await taken
      if (sig.cancelled) return
      // Pasa a la foto siguiente sin esperar la compresión
      takeShot(req.key)
      blob.then((b) => completeShot(req.key, b))
    })()
    return () => { sig.cancelled = true }
  }, [req, gl, scene, camera, nodes, advance])

  return null
}

/** Un solo mate que cambia de configuración entre foto y foto (no se rearma la escena) */
function Studio({ req }: { req: ShotRequest }) {
  const [intro] = useState(() => ({ current: 1 }))
  return (
    <group rotation-y={0.08}>
      {/* Si un material nuevo todavía baja sus texturas, se espera acá sin tocar el entorno */}
      <Suspense fallback={null}>
        <Mate config={req.config} engraveNonce={0} intro={intro} engraved autoRotate={false} pointerTilt={false} waitForTextures />
        <Snap req={req} />
      </Suspense>
    </group>
  )
}

/**
 * Lienzo oculto que genera, de a una, las imágenes que piden los componentes.
 * Solo existe mientras hay imágenes pendientes, se arma cuando el usuario no está scrolleando
 * y no tiene bucle propio: dibuja únicamente cuando saca una foto.
 */
export function ShotStudio() {
  useShotQueue()
  const req = nextShot()
  const has = !!req
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!has) { setReady(false); return }
    if (ready) return
    if (!useAppStore.getState().revealed) { setReady(true); return } // detrás del cargador: arranca ya
    return whenCalm(() => setReady(true))
  }, [has, ready])

  if (!req || !ready) return null
  return (
    <div aria-hidden="true" style={{ position: 'fixed', left: -10000, top: 0, width: SIZE, height: SIZE, pointerEvents: 'none' }}>
      <Canvas frameloop="never" dpr={1.75} camera={{ fov: 30, near: 0.1, far: 60 }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}>
        <Suspense fallback={null}>
          <Environment files="/tex/studio_small_09_512.hdr" />
          <directionalLight position={[3, 7, 4]} intensity={1.5} />
          <Studio req={req} />
          <ContactShadows position={[0, 0.001, 0]} opacity={0.4} scale={7} blur={2.6} far={3} resolution={256} color="#1E2A1F" />
        </Suspense>
      </Canvas>
    </div>
  )
}
