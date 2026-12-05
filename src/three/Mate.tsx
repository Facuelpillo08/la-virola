import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { FONTS, METALS, type Config, type MaterialKey } from '../catalog'
import { Engraver } from './engraver'
import { calabazaDetailTexture, calabazaTexture, sparkTexture, yerbaTexture } from './proceduralTextures'
import { onIdle } from './idle'

const MODEL = '/models/mate.glb'
const DRACO = '/draco/'
useGLTF.preload(MODEL, DRACO)

const TEX = '/tex/'
// Cada material baja solo sus 3 mapas (color, relieve, rugosidad), y recién cuando se elige
const SETS = {
  leatherBrown: ['brown_leather_albedo_1k.jpg', 'brown_leather_nor_gl_1k.jpg', 'brown_leather_rough_1k.jpg'],
  leather: ['leather_white_diff_1k.jpg', 'leather_white_nor_gl_1k.jpg', 'leather_white_rough_1k.jpg'],
  wood: ['dark_wood_diff_1k.jpg', 'dark_wood_nor_gl_1k.jpg', 'dark_wood_rough_1k.jpg'],
  walnut: ['black_walnut_veneer_01_diff_1k.jpg', 'black_walnut_veneer_01_nor_gl_1k.jpg', 'black_walnut_veneer_01_rough_1k.jpg'],
}
type SetKey = keyof typeof SETS
const MAT_SET: Record<Exclude<MaterialKey, 'calabaza'>, SetKey> = {
  cueroMarron: 'leatherBrown', cueroNegro: 'leather', cueroVerde: 'leather', cueroCrudo: 'leather',
  algarrobo: 'wood', quebracho: 'walnut',
}
// Tinte que multiplica la textura (el nogal de Poly Haven es beige: el quebracho real es rojizo oscuro)
const TINT: Partial<Record<MaterialKey, string>> = { cueroNegro: '#2b2b2b', cueroVerde: '#4f6a3c', cueroCrudo: '#fff0da', quebracho: '#8a4a30' }
/** Color plano mientras bajan las texturas */
const PLACEHOLDER: Record<MaterialKey, string> = {
  calabaza: '#a87a4a', cueroMarron: '#6b4630', cueroNegro: '#2b2b2b', cueroVerde: '#4f6a3c',
  cueroCrudo: '#e6dccb', algarrobo: '#7a4a2a', quebracho: '#4a2e1e',
}
const urlsOf = (k: SetKey) => SETS[k].map((f) => TEX + f)
/** Todas las texturas, para precargarlas cuando la página ya se ve */
export const ALL_TEX_URLS = (Object.keys(SETS) as SetKey[]).flatMap(urlsOf)

/** Repetición, filtrado y espacio de color de un juego de mapas (una sola vez por textura) */
function prepareSet(set: SetKey, [map, nor, rough]: THREE.Texture[]) {
  for (const t of [map, nor, rough]) {
    if (t.userData.ready) continue
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (set.startsWith('leather')) t.repeat.set(5, 2)
    else t.repeat.set(2, 1) // entera: con 1,5 la vuelta no empalma y se ve un corte
    if (t === map) t.colorSpace = THREE.SRGBColorSpace
    t.userData.ready = true
    t.needsUpdate = true
  }
  map.colorSpace = THREE.SRGBColorSpace
}

/**
 * Baja y sube a la GPU (de a una, cuando el navegador está libre) las texturas de un material
 * que la escena va a mostrar pronto, para que el cambio no frene el scroll. No dibuja nada.
 */
export function PrewarmTextures({ material }: { material: MaterialKey }) {
  const set = material === 'calabaza' ? null : MAT_SET[material]
  return set ? <PrewarmSet set={set} /> : null
}
function PrewarmSet({ set }: { set: SetKey }) {
  const gl = useThree((s) => s.gl)
  const texs = useTexture(urlsOf(set))
  useEffect(() => {
    prepareSet(set, texs)
    let i = 0
    let cancel = () => {}
    const next = () => {
      if (i >= texs.length) return
      cancel = onIdle(() => { gl.initTexture(texs[i++]); next() }, 3000)
    }
    next()
    return () => cancel()
  }, [gl, set, texs])
  return null
}

function TexturedBody({ material, geometry }: { material: Exclude<MaterialKey, 'calabaza'>; geometry: THREE.BufferGeometry }) {
  const set = MAT_SET[material]
  const [map, nor, rough] = useTexture(urlsOf(set))
  const mat = useMemo(() => {
    prepareSet(set, [map, nor, rough])
    if (set.startsWith('leather')) {
      return new THREE.MeshStandardMaterial({
        map, normalMap: nor, roughnessMap: rough, normalScale: new THREE.Vector2(1.2, 1.2),
        color: TINT[material] ?? '#ffffff',
      })
    }
    return new THREE.MeshPhysicalMaterial({ map, normalMap: nor, roughnessMap: rough, color: TINT[material] ?? '#ffffff', clearcoat: 0.35, clearcoatRoughness: 0.35 })
  }, [material, set, map, nor, rough])
  useEffect(() => () => mat.dispose(), [mat])
  return <mesh geometry={geometry} material={mat} castShadow receiveShadow />
}

type Phase = 'idle' | 'turning' | 'engraving' | 'hold'
const _from = new THREE.Vector3()
const _dir = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true)

// ---------- Precompilación de shaders ----------
// Materiales "modelo" con las mismas características que los reales (los shaders dependen de qué mapas
// tiene el material, no de cuáles). Nunca se liberan: así el programa compilado queda vivo en cada contexto.
let warmMats: THREE.Material[] | null = null
function warmMaterials() {
  if (warmMats) return warmMats
  const t = new THREE.Texture() // nunca se sube: compilar no necesita la imagen
  warmMats = [
    new THREE.MeshStandardMaterial({ map: t, normalMap: t, roughnessMap: t }), // cueros
    new THREE.MeshPhysicalMaterial({ map: t, normalMap: t, roughnessMap: t, clearcoat: 0.35, clearcoatRoughness: 0.35 }), // maderas
    new THREE.MeshStandardMaterial({ roughness: 0.6 }), // color plano mientras bajan las texturas / hilo
  ]
  return warmMats
}
const warmed = new WeakSet<THREE.WebGLRenderer>()

type Props = {
  config: Config
  engraveNonce: number
  /** 0 → 1: entrada del mate cuando termina el cargador */
  intro: { current: number }
  autoRotate?: boolean
  pointerTilt?: boolean
  /** El nombre ya aparece grabado, sin animación de láser */
  engraved?: boolean
  /** Para las fotos: esperar las texturas en el Suspense de afuera en vez de mostrar un color plano */
  waitForTextures?: boolean
}

export function Mate({ config, engraveNonce, intro, autoRotate = true, pointerTilt = true, engraved = false, waitForTextures = false }: Props) {
  const gl = useThree((s) => s.gl)
  // Sin esto three pide el log de cada shader al crearlo y eso espera la compilación en el hilo principal
  // (anulando la compilación en paralelo): era el tirón de ~70 ms por cada foto mientras gira el hero.
  gl.debug.checkShaderErrors = false
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  // Cuerpo, pie y costura modelados en Blender (blender/mate.py)
  const { nodes } = useGLTF(MODEL, DRACO) as unknown as { nodes: Record<string, THREE.Object3D> }

  const engraver = useMemo(() => {
    const e = new Engraver()
    if (engraved) e.progress = 1
    return e
  }, [engraved])
  useEffect(() => () => engraver.dispose(), [engraver])
  // Texturas procedurales compartidas por todas las escenas (se dibujan una sola vez)
  const calTex = calabazaTexture()
  const calDetail = calabazaDetailTexture()
  const yerbaTex = yerbaTexture()

  const calabazaMat = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      map: calTex, bumpMap: calDetail, bumpScale: 1.1, aoMap: calDetail, aoMapIntensity: 0.85,
      roughness: 0.52, clearcoat: 0.5, clearcoatRoughness: 0.3,
    }),
    [calTex, calDetail],
  )
  const placeholderMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.6 }), [])
  useEffect(() => { placeholderMat.color.set(PLACEHOLDER[config.material]) }, [placeholderMat, config.material])

  const metalMats = useMemo(() => ({
    virola: new THREE.MeshPhysicalMaterial({
      metalness: 1, roughness: 1,
      map: engraver.textures.color, roughnessMap: engraver.textures.rough, metalnessMap: engraver.textures.rough,
      bumpMap: engraver.textures.bump, bumpScale: 3,
      emissive: 0xffffff, emissiveMap: engraver.textures.glow, emissiveIntensity: 2.2,
    }),
    solid: new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.22 }),
    inner: new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.35, side: THREE.DoubleSide }),
    yerba: new THREE.MeshStandardMaterial({ map: yerbaTex, roughness: 1 }),
    thread: new THREE.MeshStandardMaterial({ color: '#e9dcc2', roughness: 0.85 }),
  }), [engraver, yerbaTex])

  // ---------- Geometría según la forma ----------
  const geo = useMemo(() => {
    const key = config.shape
    const m = nodes[`Shape_${key}`].userData as { vr: number; vh: number; vBase: number }
    const g = (name: string) => (nodes[name] as THREE.Mesh | undefined)?.geometry
    const vBase = m.vBase, vr = m.vr, vh = m.vh

    const mound: THREE.Vector2[] = []
    const yr = vr - 0.035, yh = vh * 0.55
    for (let i = 0; i <= 24; i++) { const t = i / 24; mound.push(new THREE.Vector2(yr * t, yh * (1 - t * t) * 0.9)) }
    mound.reverse()

    return {
      vBase, vr, vh, yerbaY: vBase + vh * 0.45,
      height: vBase + vh,
      body: g(`Body_${key}`)!,
      bodyNatural: g(`BodyNatural_${key}`)!,
      foot: g(`Foot_${key}`),
      stitches: g(`Stitches_${key}`)!,
      band: new THREE.CylinderGeometry(vr, vr * 0.975, vh, 192, 1, true, Math.PI, Math.PI * 2),
      lipTop: new THREE.TorusGeometry(vr - 0.005, 0.034, 20, 192),
      lipBot: new THREE.TorusGeometry(vr * 0.975 - 0.004, 0.022, 16, 192),
      inner: new THREE.CylinderGeometry(vr - 0.034, vr - 0.034, vh * 0.95, 96, 1, true),
      mound: new THREE.LatheGeometry(mound, 64),
    }
  }, [config.shape, nodes])
  // Libera la geometría propia (la del GLB es compartida)
  useEffect(() => () => { for (const g of [geo.band, geo.lipTop, geo.lipBot, geo.inner, geo.mound]) g.dispose() }, [geo])

  const bombilla = useMemo(() => {
    const { yerbaY, vBase, vh, vr } = geo
    const top = vBase + vh
    const bx = vr * 0.42
    const path = config.bombilla === 'pico'
      ? new THREE.CatmullRomCurve3([
          new THREE.Vector3(bx, yerbaY - 0.35, 0.08), new THREE.Vector3(bx + 0.12, top + 0.45, 0.05),
          new THREE.Vector3(bx + 0.26, top + 0.86, 0), new THREE.Vector3(bx + 0.42, top + 1.1, 0),
          new THREE.Vector3(bx + 0.62, top + 1.2, 0), new THREE.Vector3(bx + 0.84, top + 1.2, 0),
        ])
      : new THREE.CatmullRomCurve3([new THREE.Vector3(bx, yerbaY - 0.35, 0.08), new THREE.Vector3(bx + 0.72, top + 1.3, -0.05)])
    const end = path.getPoint(1)
    const tipQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), path.getTangent(1))
    const ringP = path.getPoint(0.62)
    const ringQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), path.getTangent(0.62))
    return { tube: new THREE.TubeGeometry(path, 96, 0.036, 16), end, tipQ, ringP, ringQ }
  }, [geo, config.bombilla])
  useEffect(() => () => bombilla.tube.dispose(), [bombilla])

  // Hilo claro sobre cuero oscuro, hilo marrón sobre cuero crudo
  useEffect(() => {
    metalMats.thread.color.set(config.material === 'cueroCrudo' ? '#6b4a2e' : '#e9dcc2')
  }, [config.material, metalMats])

  // ---------- Metal ----------
  useEffect(() => {
    const m = METALS[config.metal]
    for (const mat of [metalMats.virola, metalMats.solid, metalMats.inner]) mat.color.set(m.color)
    metalMats.solid.roughness = m.rough
  }, [config.metal, metalMats])

  // ---------- Grabado ----------
  const phase = useRef<Phase>('idle')
  const t0 = useRef(0)
  const target = useRef(0)
  const spin = useRef<THREE.Group>(null)
  const tilt = useRef<THREE.Group>(null)
  const spark = useRef<THREE.Group>(null)
  const sparkLight = useRef<THREE.PointLight>(null)
  const sparkSprite = useRef<THREE.Sprite>(null)
  const beam = useRef<THREE.Group>(null)
  const lastNonce = useRef(engraveNonce)

  // Redibuja solo cuando cambia algo que se ve en la virola (nombre, letra, metal o forma).
  // Si cambia el nombre, lo grabado se borra hasta que vuelva a pasar el láser.
  const cfg = useRef(config)
  cfg.current = config
  const lastName = useRef(config.name)
  useEffect(() => {
    engraver.resize(geo.vr, geo.vh)
    const nameChanged = config.name !== lastName.current
    lastName.current = config.name
    if (phase.current === 'engraving') return // el láser ya redibuja en cada cuadro
    if (nameChanged && !engraved) engraver.progress = 0
    engraver.draw(cfg.current)
  }, [engraver, geo, config.name, config.font, config.metal, engraved])

  // Nuevo pedido de grabado: girar al frente y grabar
  useEffect(() => {
    if (engraveNonce === lastNonce.current) return
    lastNonce.current = engraveNonce
    if (!config.name.trim() || !spin.current) return
    engraver.progress = 0
    engraver.heat = 0
    engraver.draw(config)
    const rot = spin.current.rotation.y
    target.current = Math.ceil((rot + 0.25) / (Math.PI * 2)) * Math.PI * 2
    phase.current = 'turning'
  }, [engraveNonce, config, engraver])

  const sparkTex = sparkTexture()

  // Las letras del grabado que bajan después del cargador: cuando llegan, se redibuja la virola
  useEffect(() => {
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined
    if (!fonts) return
    let alive = true
    const redraw = () => { if (alive && phase.current !== 'engraving') engraver.draw(cfg.current) }
    fonts.addEventListener('loadingdone', redraw)
    const f = FONTS[config.font]
    const spec = `${f.weight} 40px ${f.css}`
    if (!fonts.check(spec)) fonts.load(spec).then(redraw, () => {})
    return () => { alive = false; fonts.removeEventListener('loadingdone', redraw) }
  }, [engraver, config.font])

  // Chispas
  const N = 120
  const sparks = useMemo(() => {
    const pos = new Float32Array(N * 3).fill(-99)
    const col = new Float32Array(N * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { g, pos, col, vel: new Float32Array(N * 3), life: new Float32Array(N), max: new Float32Array(N), idx: 0, active: false }
  }, [])

  const pointer = useThree((s) => s.pointer)

  useFrame((_, dtRaw) => {
    const dt = Math.min(0.05, dtRaw)
    const s = spin.current, tg = tilt.current
    if (!s || !tg) return

    // Entrada
    const k = intro.current
    tg.scale.setScalar(0.82 + 0.18 * k)
    tg.position.y = -0.6 * (1 - k)

    // Inclinación suave siguiendo el mouse
    if (pointerTilt) {
      tg.rotation.x += ((-pointer.y * 0.12) - tg.rotation.x) * 0.05
      tg.rotation.z += ((-pointer.x * 0.06) - tg.rotation.z) * 0.05
    }

    if (phase.current === 'turning') {
      s.rotation.y += (target.current - s.rotation.y) * Math.min(1, dt * 4.5)
      if (Math.abs(target.current - s.rotation.y) < 0.01) {
        s.rotation.y = target.current
        phase.current = 'engraving'
        t0.current = performance.now()
      }
    } else if (phase.current === 'engraving') {
      const now = performance.now()
      const el = (now - t0.current) / 1000
      const dur = 1.1 + config.name.trim().length * 0.16
      const lin = Math.min(1, el / dur)
      const p = lin < 1 ? 0.5 - Math.cos(lin * Math.PI) / 2 : 1 // arranca y frena suave
      engraver.progress = p
      engraver.heat = 1
      // Barrido: el punto sube y baja sobre la altura de las letras mientras avanza (raster de un láser real)
      const sweep = Math.sin(el * Math.PI * 2 * 6.5)
      engraver.spotY = engraver.H / 2 + sweep * engraver.textH * 0.5
      engraver.draw(config)
      const theta = Math.PI + engraver.edgeU * Math.PI * 2
      const nx = Math.sin(theta), nz = Math.cos(theta)
      const r = geo.vr * 1.012
      const y = geo.vBase + geo.vh * (1 - engraver.spotY / engraver.H)
      const fade = Math.min(1, lin / 0.06, (1 - lin) / 0.05) // el haz se prende y se apaga, no aparece de golpe
      const flick = 0.85 + Math.sin(now * 0.09) * 0.08 + Math.random() * 0.07
      if (spark.current && sparkLight.current && sparkSprite.current) {
        spark.current.visible = p < 1
        spark.current.position.set(nx * r, y, nz * r)
        sparkLight.current.intensity = 4.5 * fade * flick
        sparkSprite.current.scale.setScalar((0.22 + 0.1 * flick) * fade)
      }
      if (beam.current && spark.current) {
        const b = beam.current
        b.visible = p < 1
        _from.set(0.55, geo.height + 2.6, geo.vr + 1.4)
        _dir.copy(spark.current.position).sub(_from)
        const len = _dir.length()
        b.position.copy(_from).addScaledVector(_dir, 0.5)
        b.quaternion.setFromUnitVectors(_up, _dir.normalize())
        b.scale.set(fade, len, fade)
        for (const c of b.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (c.userData.o as number) * flick
      }
      for (let i = 0; i < 4 && p < 1; i++) {
        const j = sparks.idx++ % N
        const sp = spark.current!.position
        sparks.pos[j * 3] = sp.x; sparks.pos[j * 3 + 1] = sp.y; sparks.pos[j * 3 + 2] = sp.z
        // Salen despedidas de la superficie, abiertas hacia los costados, y caen con la gravedad
        const sp0 = (0.7 + Math.random() * 1.8) * fade
        const side = (Math.random() - 0.5) * 1.6
        sparks.vel[j * 3] = nx * sp0 + nz * side
        sparks.vel[j * 3 + 1] = Math.random() * 1.5 - 0.1
        sparks.vel[j * 3 + 2] = nz * sp0 - nx * side
        sparks.life[j] = sparks.max[j] = 0.35 + Math.random() * 0.45
        sparks.active = true
      }
      if (p >= 1) { phase.current = 'hold'; t0.current = now; engraver.draw(config) }
    } else if (phase.current === 'hold') {
      // El metal recién grabado se enfría: de naranja a su color en menos de un segundo
      const el = performance.now() - t0.current
      if (engraver.heat > 0) {
        engraver.heat = Math.max(0, 1 - el / 900)
        engraver.draw(config)
      }
      if (el > 2200) phase.current = 'idle'
    } else if (autoRotate) {
      s.rotation.y += dt * 0.32 * k
    }

    // Chispas: solo se recorren (y se suben a la GPU) mientras queda alguna viva
    if (!sparks.active) return
    let any = false
    for (let j = 0; j < N; j++) {
      if (sparks.life[j] > 0) {
        any = true
        sparks.life[j] -= dt
        sparks.vel[j * 3 + 1] -= 3.2 * dt
        sparks.pos[j * 3] += sparks.vel[j * 3] * dt
        sparks.pos[j * 3 + 1] += sparks.vel[j * 3 + 1] * dt
        sparks.pos[j * 3 + 2] += sparks.vel[j * 3 + 2] * dt
        // Blanco caliente → naranja → rojo apagado (con mezcla aditiva, oscuro = invisible)
        const h = Math.max(0, sparks.life[j] / sparks.max[j])
        sparks.col[j * 3] = Math.sqrt(h); sparks.col[j * 3 + 1] = 0.8 * h * h + 0.15 * h; sparks.col[j * 3 + 2] = 0.6 * h * h * h
        if (sparks.life[j] <= 0) sparks.pos[j * 3 + 1] = -99
      }
    }
    sparks.g.attributes.position.needsUpdate = true
    sparks.g.attributes.color.needsUpdate = true
    sparks.active = any
  })

  // Precompila, mientras el cargador todavía tapa la página, los shaders que esta escena va a necesitar
  // después: los otros materiales del cuerpo y todo con la luz del láser encendida (agregar una luz
  // cambia el shader de todos los materiales y era un tirón justo al empezar cada grabado).
  useEffect(() => {
    if (engraved || warmed.has(gl)) return
    let raf = 0
    let cancelIdle = () => {}
    // Después de un par de cuadros (las hojas ya tienen su color por instancia)
    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        cancelIdle = onIdle(() => {
          if (warmed.has(gl)) return
          warmed.add(gl)
          const g = new THREE.Group()
          for (const m of warmMaterials()) g.add(new THREE.Mesh(geo.body, m))
          g.add(new THREE.Mesh(geo.bodyNatural, calabazaMat))
          const noop = () => {}
          gl.compileAsync(g, camera, scene).catch(noop)
          const sp = spark.current, bm = beam.current
          if (sp && bm) {
            const was = sp.visible
            sp.visible = bm.visible = true // solo mientras se arma el shader (es sincrónico): no llega a dibujarse
            gl.compileAsync(scene, camera).catch(noop)
            gl.compileAsync(g, camera, scene).catch(noop)
            sp.visible = bm.visible = was
          }
        }, 800)
      })
    })
    return () => { cancelAnimationFrame(raf); cancelIdle() }
  }, [gl, scene, camera, geo, calabazaMat, engraved])

  return (
    <>
    {/* Contraluz suave que marca el contorno */}
    <directionalLight position={[-4, 4, -5]} intensity={0.9} color="#fff3e2" />
    <group ref={tilt}>
      <group ref={spin}>
        {config.material === 'calabaza' ? (
          <mesh geometry={geo.bodyNatural} material={calabazaMat} castShadow receiveShadow />
        ) : waitForTextures ? (
          <TexturedBody material={config.material} geometry={geo.body} />
        ) : (
          <Suspense fallback={<mesh geometry={geo.body} material={placeholderMat} />}>
            <TexturedBody material={config.material} geometry={geo.body} />
          </Suspense>
        )}
        {geo.foot && <mesh geometry={geo.foot} material={metalMats.solid} castShadow receiveShadow />}
        {config.material.startsWith('cuero') && <mesh geometry={geo.stitches} material={metalMats.thread} />}
        <mesh geometry={geo.band} material={metalMats.virola} position-y={geo.vBase + geo.vh / 2} castShadow />
        <mesh geometry={geo.lipTop} material={metalMats.solid} rotation-x={Math.PI / 2} position-y={geo.vBase + geo.vh} />
        <mesh geometry={geo.lipBot} material={metalMats.solid} rotation-x={Math.PI / 2} position-y={geo.vBase} />
        <mesh geometry={geo.inner} material={metalMats.inner} position-y={geo.vBase + geo.vh / 2 + geo.vh * 0.02} />
        <mesh geometry={geo.mound} material={metalMats.yerba} position-y={geo.yerbaY} rotation-z={0.16} receiveShadow />
        <group>
          <mesh geometry={bombilla.tube} material={metalMats.solid} castShadow />
          <mesh material={metalMats.solid} position={bombilla.end} quaternion={bombilla.tipQ} scale={[1, 0.7, 1.25]}>
            <sphereGeometry args={[0.05, 20, 12]} />
          </mesh>
          <mesh material={metalMats.solid} position={bombilla.ringP} quaternion={bombilla.ringQ}>
            <torusGeometry args={[0.045, 0.014, 12, 32]} />
          </mesh>
        </group>
        <group ref={spark} visible={false}>
          <pointLight ref={sparkLight} color="#ff9a50" intensity={0} distance={2.2} decay={2} />
          <sprite ref={sparkSprite}>
            <spriteMaterial map={sparkTex} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
          </sprite>
        </group>
        {/* Haz del láser: núcleo fino y un halo más ancho y tenue */}
        <group ref={beam} visible={false}>
          <mesh geometry={beamGeo} scale={[0.0045, 1, 0.0045]} userData={{ o: 0.95 }}>
            <meshBasicMaterial color="#fff1dc" blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh geometry={beamGeo} scale={[0.02, 1, 0.02]} userData={{ o: 0.22 }}>
            <meshBasicMaterial color="#ff7a30" blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
        <points geometry={sparks.g} frustumCulled={false}>
          <pointsMaterial vertexColors size={0.03} blending={THREE.AdditiveBlending} transparent depthWrite={false} toneMapped={false} />
        </points>
      </group>
    </group>
    </>
  )
}
