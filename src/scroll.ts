import type Lenis from 'lenis'

/** Un solo dueño del scroll: si Lenis está activo, los saltos pasan por él (el scroll nativo suave se pelea con Lenis) */
let lenis: Lenis | null = null
export const setLenis = (l: Lenis | null) => { lenis = l }

export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1.2 })
  else window.scrollTo({ top: y, behavior: 'smooth' })
}

export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { duration: 1.4 })
  else el.scrollIntoView({ behavior: 'smooth' })
}
