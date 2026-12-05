import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'
import gsap from 'gsap'
import { SHAPES } from '../catalog'
import { shotsRequested, useShotsLeft } from '../three/shots'
import { startArt, type ArtEvent, type ArtInit, type ArtState } from './loaderArt'

// En la segunda visita de la sesión el cargador dura lo justo; y nunca más de MAX_MS aunque algo tarde
const REPEAT = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('lv-visto') === '1'
const MIN_MS = REPEAT ? 500 : 1800
// Tope por si un equipo muy lento no termina las fotos: la página se muestra igual
const MAX_MS = 16000
// Se espera solo lo que se ve al abrir: las letras de la interfaz y la del grabado de entrada (cursiva)
const CRITICAL_FONTS = ['500 40px "Fraunces"', '300 40px "Fraunces"', '400 16px "Manrope"', '400 40px "Great Vibes"']
// Las otras letras del grabado se piden enseguida, sin frenar la entrada
const LATER_FONTS = ['italic 700 40px "Playfair Display"', '400 40px "Bebas Neue"']
// En la segunda visita el láser es más corto
const LASER_MS = REPEAT ? 450 : 800
const PHRASES = ['Curando la calabaza', 'Cosiendo el cuero', 'Puliendo la virola', 'Grabando tu nombre']

// Silueta del imperial con las proporciones del modelo 3D (viewBox 300 x 330, 100 px por unidad)
const VB_W = 300, VB_H = 330, CX = 150, BASE = 300, U = 100
const IMP = SHAPES.imperial
const VIR_TOP = BASE - (IMP.pts[IMP.pts.length - 1][1] - 0.07 + IMP.vh) * U
const VIR_BOT = VIR_TOP + IMP.vh * U
const VIR_MID = (VIR_TOP + VIR_BOT) / 2
const VIR_L = CX - IMP.vr * U, VIR_R = CX + IMP.vr * U

/** Medio perfil (derecho o izquierdo), suavizado con Catmull-Rom, cortado donde empieza la virola */
function halfBody(side: 1 | -1) {
  const raw = IMP.pts.map(([r, h]) => [CX + side * r * U, BASE - h * U] as const)
  const pts: (readonly [number, number])[] = []
  for (let i = 0; i < raw.length; i++) {
    const [x, y] = raw[i]
    if (y >= VIR_BOT) { pts.push(raw[i]); continue }
    const [px, py] = raw[i - 1]
    const t = (py - VIR_BOT) / (py - y)
    pts.push([px + (x - px) * t, VIR_BOT])
    break
  }
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d
}
const BODY_R = halfBody(1)
const BODY_L = halfBody(-1)
const VIROLA = `M${VIR_L} ${VIR_BOT} V${VIR_TOP} H${VIR_R} V${VIR_BOT} Z`
const VIR_LINES = `M${VIR_L} ${VIR_TOP + IMP.vh * U * 0.09} H${VIR_R} M${VIR_L} ${VIR_TOP + IMP.vh * U * 0.91} H${VIR_R}`
const BOMBILLA = `M${CX + 46} ${VIR_TOP} L${CX + 66} ${VIR_TOP - 52} Q${CX + 71} ${VIR_TOP - 68} ${CX + 88} ${VIR_TOP - 72}`

const PATHS = [BODY_R, BODY_L, VIROLA, VIR_LINES, BOMBILLA]

/** Largo de cada trazo (para dibujarlo de a poco con un guion) */
function pathLengths() {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  return PATHS.map((d) => { el.setAttribute('d', d); return el.getTotalLength() })
}

/**
 * Cargador: el contorno de un mate imperial se dibuja con una línea según lo que va cargando;
 * al cerrarse, un láser graba "La Virola" en la virola. Después la pantalla se abre en dos
 * desde la línea de la virola y aparece el hero.
 */
export function Loader({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const { progress, active } = useProgress()
  // También se esperan las fotos de los mates de toda la página: generarlas con la página ya a la vista
  // trababa el giro del hero. Así se arman mientras el cargador tapa todo.
  const shotsLeft = useShotsLeft()
  const requested = shotsRequested()
  const shotsDone = requested > 0 && shotsLeft === 0
  const [fontsReady, setFontsReady] = useState(false)
  const [phrase, setPhrase] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLCanvasElement>(null)
  const cut = useRef<HTMLDivElement>(null)
  const started = useRef(performance.now())
  const model = active ? progress : 100
  const shots = requested ? ((requested - shotsLeft) / requested) * 100 : 0
  const target = shotsDone ? Math.max(model, 100) : model * 0.4 + shots * 0.6
  const ready = fontsReady && !active && shotsDone
  const latest = useRef<ArtState>({ target: 0, ready: false, fontsOk: false })
  latest.current = { target, ready, fontsOk: fontsReady }
  // El dibujo se arma una sola vez (transferControlToOffscreen no se puede repetir, y en desarrollo
  // StrictMode monta dos veces): queda en una ref y se cierra recién cuando el cargador se va de verdad
  const pipe = useRef<{ send: (s: ArtState) => void; stop: () => void } | null>(null)
  const handler = useRef<(e: ArtEvent) => void>(() => {})
  const kill = useRef(0)

  useEffect(() => {
    Promise.all(CRITICAL_FONTS.map((f) => document.fonts.load(f))).finally(() => {
      setFontsReady(true)
      for (const f of LATER_FONTS) document.fonts.load(f).catch(() => {})
    })
  }, [])

  // Lo que va cargando se le pasa al dibujo (que corre aparte)
  useEffect(() => { pipe.current?.send({ target, ready, fontsOk: fontsReady }) }, [target, ready, fontsReady])

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cv = art.current
    if (!cv) return
    let laserOn = false
    // Frases por tiempo hasta que arranca el láser
    const timers = [1, 2].map((i) => setTimeout(() => { if (!laserOn) setPhrase(i) }, i * 900))

    const exit = (frame: ImageBitmap | null) => {
      try { sessionStorage.setItem('lv-visto', '1') } catch { /* modo privado */ }
      const top = layer.current, r = root.current, box = cv.getBoundingClientRect()
      if (!top || !r) { onReveal(); onDone(); return }
      if (reduced) {
        gsap.timeline({ onComplete: onDone }).add(onReveal, 0).to(r, { opacity: 0, duration: 0.4 }, 0)
        return
      }
      // Corte en la línea de la virola: dos copias del cargador, una recortada arriba y otra abajo
      const H = window.innerHeight
      const Y = box.top + (VIR_MID / VB_H) * box.height
      const bottom = top.cloneNode(true) as HTMLDivElement
      // El canvas no se copia con cloneNode: se le pasa el último cuadro
      const copy = bottom.querySelector('canvas')
      const src = frame ?? cv
      if (copy) {
        copy.width = src.width; copy.height = src.height
        try { copy.getContext('2d')?.drawImage(src, 0, 0) } catch { /* canvas ya transferido */ }
      }
      frame?.close()
      bottom.setAttribute('aria-hidden', 'true')
      r.appendChild(bottom)
      gsap.set(top, { clipPath: `inset(0px 0px ${H - Y}px 0px)` })
      gsap.set(bottom, { clipPath: `inset(${Y}px 0px 0px 0px)` })
      gsap.set(cut.current, { top: Y })
      gsap.timeline({ onComplete: onDone })
        .fromTo(cut.current, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.35, ease: 'power3.inOut' }, 0)
        .add(onReveal, 0.35)
        .to(cut.current, { opacity: 0, duration: 0.25 }, 0.35)
        .to(top, { y: -Y, duration: 0.9, ease: 'expo.inOut' }, 0.35)
        .to(bottom, { y: H - Y, duration: 0.9, ease: 'expo.inOut' }, 0.35)
    }
    handler.current = (e: ArtEvent) => {
      if (e.type === 'laser') { laserOn = true; setPhrase(3) }
      else exit(e.frame)
    }
    clearTimeout(kill.current)

    if (!pipe.current) {
      const rect = cv.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const init: ArtInit = {
        w: Math.max(1, Math.round(rect.width * dpr)), h: Math.max(1, Math.round(rect.height * dpr)),
        vbW: VB_W, vbH: VB_H, paths: PATHS, lengths: pathLengths(),
        lineWidth: window.matchMedia('(min-width: 768px)').matches ? 1.15 : 2,
        cx: CX, virMid: VIR_MID, reduced, minMs: MIN_MS, laserMs: LASER_MS, maxMs: MAX_MS,
        elapsed0: performance.now() - started.current,
        fontUrl: `${location.origin}/fonts/great-vibes-latin-400-normal.woff2`,
      }
      const onEvent = (e: ArtEvent) => handler.current(e)
      if ('transferControlToOffscreen' in cv && typeof Worker !== 'undefined') {
        const off = cv.transferControlToOffscreen()
        const w = new Worker(new URL('./loaderWorker.ts', import.meta.url), { type: 'module' })
        w.onmessage = (m: MessageEvent<ArtEvent>) => onEvent(m.data)
        w.postMessage({ init, canvas: off }, [off])
        pipe.current = { send: (state) => w.postMessage({ state }), stop: () => w.terminate() }
      } else {
        const a = startArt(cv, init, onEvent)
        pipe.current = { send: a.set, stop: a.stop }
      }
      pipe.current?.send(latest.current)
    }
    return () => {
      timers.forEach(clearTimeout)
      // Si es el desmontaje de prueba de StrictMode, el montaje siguiente lo cancela
      kill.current = window.setTimeout(() => { pipe.current?.stop(); pipe.current = null }, 1500)
    }
    // Se arma una sola vez: transferControlToOffscreen no se puede repetir sobre el mismo canvas
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={root} className="fixed inset-0 z-[100] text-crema" role="status" aria-live="polite" aria-label="Cargando la página">
      <div ref={layer} className="absolute inset-0 grid place-items-center bg-musgo">
        <div className="flex flex-col items-center gap-7">
          <canvas ref={art} width={VB_W} height={VB_H} aria-hidden="true" className="h-[40vh] max-h-[380px] w-auto md:h-[50vh] md:max-h-[460px]" />
          {/* Frases del proceso, de a una con un deslizado vertical */}
          <div className="h-5 overflow-hidden text-[11px] font-medium uppercase leading-5 tracking-[0.32em] text-crema/70 md:text-xs">
            <div className="transition-transform duration-700 ease-out-expo" style={{ transform: `translateY(${-phrase * 1.25}rem)` }}>
              {PHRASES.map((p, i) => <p key={p} className="h-5 text-center" aria-hidden={i !== phrase}>{p}</p>)}
            </div>
          </div>
        </div>
      </div>
      {/* Línea del corte: el láser abre la pantalla en dos */}
      <div ref={cut} className="pointer-events-none absolute inset-x-0 z-10 h-px origin-center bg-cobre opacity-0 shadow-[0_0_14px_2px_rgba(201,115,63,0.6)]" />
    </div>
  )
}
