/**
 * Para el trabajo pesado que no es urgente (fotos del estudio, precompilar shaders, subir texturas):
 * esperar a que el usuario no esté scrolleando ni arrastrando y a que el navegador esté libre.
 */
let lastActivity = 0
let pressed = false
let listening = false

function listen() {
  if (listening || typeof window === 'undefined') return
  listening = true
  const mark = () => { lastActivity = performance.now() }
  const opts = { passive: true, capture: true } as const
  // Lenis sigue emitiendo "scroll" mientras frena, así que esto cubre también la inercia
  window.addEventListener('scroll', mark, opts)
  window.addEventListener('wheel', mark, opts)
  window.addEventListener('touchmove', mark, opts)
  window.addEventListener('keydown', mark, opts)
  window.addEventListener('pointerdown', () => { pressed = true; mark() }, opts)
  const up = () => { pressed = false; mark() }
  window.addEventListener('pointerup', up, opts)
  window.addEventListener('pointercancel', up, opts)
  window.addEventListener('blur', up, opts)
}

type IdleFn = (cb: () => void, opts?: { timeout: number }) => number
const ric: IdleFn = typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function'
  ? (cb, o) => window.requestIdleCallback(cb, o)
  : (cb) => window.setTimeout(cb, 120)
const cic = (id: number) => {
  if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(id)
  else window.clearTimeout(id)
}

/** Llama a cb cuando el navegador está libre. Devuelve la función para cancelar. */
export function onIdle(cb: () => void, timeout = 2000) {
  const id = ric(cb, { timeout })
  return () => cic(id)
}

/**
 * Llama a cb cuando pasaron `quiet` ms sin scroll ni arrastre y el navegador está libre.
 * Si el usuario no para nunca, lo hace igual a los `maxWait` ms para que nada quede esperando para siempre.
 */
export function whenCalm(cb: () => void, { quiet = 280, maxWait = 3500 } = {}) {
  listen()
  const start = performance.now()
  let timer = 0
  let cancelIdle: (() => void) | null = null
  let done = false
  const check = () => {
    if (done) return
    const now = performance.now()
    const late = now - start > maxWait
    const since = now - lastActivity
    if (!late && (pressed || since < quiet)) {
      timer = window.setTimeout(check, pressed ? 150 : quiet - since + 16)
      return
    }
    cancelIdle = onIdle(() => {
      cancelIdle = null
      if (done) return
      const n = performance.now()
      if (n - start <= maxWait && (pressed || n - lastActivity < quiet)) { check(); return }
      done = true
      cb()
    }, late ? 50 : 1000)
  }
  check()
  return () => { done = true; window.clearTimeout(timer); cancelIdle?.() }
}

/** Promesa de whenCalm, que se puede abortar */
export function calm(signal: { cancelled: boolean }, opts?: { quiet?: number; maxWait?: number }) {
  return new Promise<boolean>((resolve) => {
    whenCalm(() => resolve(!signal.cancelled), opts)
  })
}
