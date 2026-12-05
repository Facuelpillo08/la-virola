/**
 * Dibujo del cargador (contorno del mate, láser y chispas) en un canvas.
 * Corre en un worker con OffscreenCanvas: así sigue fluido aunque el hilo principal esté
 * ocupado armando el 3D (había cortes de hasta 0,8 s). Sin OffscreenCanvas corre en la página.
 */
export type ArtInit = {
  /** Tamaño del canvas en píxeles reales */
  w: number
  h: number
  vbW: number
  vbH: number
  /** Trazos en orden: cuerpo der., cuerpo izq., virola, líneas de la virola, bombilla */
  paths: string[]
  lengths: number[]
  lineWidth: number
  cx: number
  virMid: number
  reduced: boolean
  minMs: number
  laserMs: number
  maxMs: number
  /** Cuánto hace que arrancó el cargador (ms) */
  elapsed0: number
  fontUrl: string
}
export type ArtState = { target: number; ready: boolean; fontsOk: boolean }
export type ArtEvent = { type: 'laser' } | { type: 'done'; frame: ImageBitmap | null }

type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D
type Spark = { x: number; y: number; vx: number; vy: number; life: number }

const CREMA = '#F4F1E8', COBRE = '#C9733F'
const FONT_PX = 27
const N_SPARKS = 24
const easeInOut = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2
const seg = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)))

export function startArt(
  canvas: OffscreenCanvas | HTMLCanvasElement,
  o: ArtInit,
  emit: (e: ArtEvent) => void,
) {
  canvas.width = o.w
  canvas.height = o.h
  const g = canvas.getContext('2d') as Ctx | null
  if (!g) { emit({ type: 'done', frame: null }); return { set() {}, stop() {} } }
  const paths = o.paths.map((d) => new Path2D(d))
  const k = o.w / o.vbW
  const state: ArtState = { target: 0, ready: false, fontsOk: false }
  const sparks: Spark[] = []
  const t0 = performance.now() - o.elapsed0
  let shown = 0, vel = 0, laserAt = 0, done = false, stopped = false
  let last = performance.now()

  // La letra del grabado también tiene que estar en el worker
  const fonts = (globalThis as unknown as { fonts?: FontFaceSet }).fonts
  if (typeof FontFace !== 'undefined' && fonts && !('documentElement' in globalThis)) {
    const ff = new FontFace('Great Vibes', `url(${o.fontUrl})`)
    ff.load().then((f) => { fonts.add(f); warm() }).catch(() => {})
  } else warm()

  // La primera vez que se dibuja una letra cuesta (se arman los glifos): se hace antes del láser,
  // fuera de la vista, para que el grabado no arranque con un corte
  function warm() {
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(64, 32) : null
    const w = c?.getContext('2d')
    if (!w) return
    w.font = `${FONT_PX * k}px "Great Vibes", cursive`
    w.measureText('La Virola')
    w.fillText('La Virola', 0, 20)
  }

  const raf: (cb: (t: number) => void) => unknown =
    typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (cb) => setTimeout(() => cb(performance.now()), 16)

  const drawOutline = (p: number) => {
    const parts = [seg(p, 0, 0.6), seg(p, 0, 0.6), seg(p, 0.55, 0.85), seg(p, 0.7, 0.9), seg(p, 0.85, 1)]
    g.lineWidth = o.lineWidth
    g.lineCap = 'round'; g.lineJoin = 'round'
    parts.forEach((v, i) => {
      if (v <= 0) return
      const L = o.lengths[i]
      g.setLineDash([L * v, L * 2])
      g.strokeStyle = i === 4 ? COBRE : CREMA
      g.globalAlpha = i === 3 ? 0.3 : 1
      g.stroke(paths[i])
    })
    g.setLineDash([])
    g.globalAlpha = 1
  }

  /** Grabado de la marca: la letra queda en crema, lo recién grabado brilla y se enfría */
  const drawLaser = (t: number, now: number, f: number) => {
    g.font = `${FONT_PX}px "Great Vibes", cursive`
    g.textAlign = 'center'; g.textBaseline = 'middle'
    const tw = g.measureText('La Virola').width
    const x0 = o.cx - tw / 2
    const on = t < 1
    const x = x0 + tw * easeInOut(Math.min(1, t))
    const y = o.virMid + Math.sin(now * 0.04) * FONT_PX * 0.3
    g.save()
    g.beginPath(); g.rect(0, 0, x, o.vbH); g.clip()
    g.fillStyle = CREMA
    g.fillText('La Virola', o.cx, o.virMid + 1)
    const heat = on ? 1 : Math.max(0, 1 - (t - 1) * 3)
    if (heat > 0) {
      const grd = g.createLinearGradient(x - 46, 0, x, 0)
      grd.addColorStop(0, 'rgba(201,115,63,0)'); grd.addColorStop(0.6, 'rgba(201,115,63,1)'); grd.addColorStop(1, 'rgba(255,241,220,1)')
      g.globalAlpha = heat; g.fillStyle = grd
      g.fillText('La Virola', o.cx, o.virMid + 1)
    }
    g.restore()
    if (on) {
      // Haz y punto del láser
      g.globalAlpha = 0.35; g.strokeStyle = COBRE; g.lineWidth = 0.8
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, 0); g.stroke()
      g.globalAlpha = 0.85 + Math.random() * 0.15
      const rg = g.createRadialGradient(x, y, 0, x, y, 9)
      rg.addColorStop(0, '#FFF8EC'); rg.addColorStop(0.25, 'rgba(255,176,112,0.9)'); rg.addColorStop(1, 'rgba(201,115,63,0)')
      g.fillStyle = rg; g.fillRect(x - 9, y - 9, 18, 18)
      if (!o.reduced) {
        for (let n = 0; n < 2; n++) {
          sparks.push({ x, y, vx: (Math.random() - 0.3) * 1.6, vy: -Math.random() * 1.8, life: 1 })
          if (sparks.length > N_SPARKS) sparks.shift()
        }
      }
    }
    g.fillStyle = '#FFB070'
    for (const sp of sparks) {
      // f = cuadros de 60 Hz que pasaron: misma velocidad con cualquier pantalla
      sp.x += sp.vx * f; sp.y += sp.vy * f; sp.vy += 0.16 * f; sp.life -= 0.045 * f
      if (sp.life <= 0) continue
      g.globalAlpha = sp.life
      g.beginPath(); g.arc(sp.x, sp.y, 0.6 + sp.life * 1.1, 0, Math.PI * 2); g.fill()
    }
    g.globalAlpha = 1
  }

  const tick = (now: number) => {
    if (stopped) return
    const dt = Math.min(now - last, 50) / 1000
    last = now
    const elapsed = now - t0
    const ready = state.ready || elapsed > o.maxMs

    // Lo que se dibuja sigue a la carga real con un resorte (acelera y frena suave aunque la carga
    // llegue a saltos), sin pasar de una curva de tiempo mínima; mientras espera, sigue avanzando apenas
    const timeCap = 100 * easeInOut(Math.min(1, elapsed / o.minMs))
    const creep = 96 * (1 - Math.exp(-elapsed / 5000))
    const goal = ready ? 100 : Math.min(Math.max(state.target, creep), timeCap, state.fontsOk ? 97 : 92)
    const w = ready ? 9 : 4
    vel += (w * w * (goal - shown) - 2 * w * vel) * dt
    shown = Math.min(100, shown + vel * dt)
    if (ready && shown > 99.6) shown = 100

    if (!laserAt && ready && shown >= 100) { laserAt = now; emit({ type: 'laser' }) }
    const t = laserAt ? (now - laserAt) / o.laserMs : 0

    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, o.w, o.h)
    g.setTransform(k, 0, 0, k, 0, 0)
    drawOutline(shown / 100)
    if (laserAt) drawLaser(t, now, dt * 60)

    if (laserAt && t >= 1.2 && !done) {
      done = true
      // El último cuadro, para la mitad de abajo de la apertura
      const frame = 'transferToImageBitmap' in canvas ? createImageBitmap(canvas) : Promise.resolve(null)
      frame.then((b) => emit({ type: 'done', frame: b }), () => emit({ type: 'done', frame: null }))
    }
    // Después de la salida se sigue dibujando solo mientras caen chispas
    if (!done || sparks.some((s) => s.life > 0)) raf(tick)
  }
  raf(tick)

  return {
    set(s: ArtState) { Object.assign(state, s) },
    stop() { stopped = true },
  }
}
