import { useEffect, useState, type RefObject } from 'react'

/**
 * true mientras el elemento está en pantalla (con un margen). Se usa para pausar
 * las escenas 3D que no se ven: <Canvas frameloop={inView ? 'always' : 'never'}>.
 */
export function useInView(ref: RefObject<Element | null>, margin = '150px') {
  const [inView, setInView] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, margin])
  return inView
}
