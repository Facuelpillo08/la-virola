import { useCallback, useEffect, useRef, useState } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { StoreProvider, useActions } from './state'
import { Loader } from './components/Loader'
import { Hero } from './components/Hero'
import { Handmade } from './components/Handmade'
import { Materials } from './components/Materials'
import { Configurator } from './components/Configurator'
import { Process } from './components/Process'
import { Benefits } from './components/Benefits'
import { Gallery } from './components/Gallery'
import { Faq } from './components/Faq'
import { Closing } from './components/Closing'
import { ShotStudio } from './three/ShotStudio'
import { ALL_TEX_URLS } from './three/Mate'

// Las texturas de todos los materiales bajan desde el principio (son ~1 MB): las fotos del cargador
// las necesitan y así no espera cada material por separado
useTexture.preload(ALL_TEX_URLS)
import { setLenis } from './scroll'
import { useTexture } from '@react-three/drei'

gsap.registerPlugin(ScrollTrigger)

function Page() {
  const { setRevealed } = useActions()
  // Valor mutable 0 → 1 que comparten el hero (GSAP) y la escena 3D (useFrame)
  const [intro] = useState(() => ({ current: 0 }))
  const [loading, setLoading] = useState(true)
  const lenis = useRef<Lenis | null>(null)

  // Scroll suave (desactivado con "reducir movimiento")
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const l = new Lenis({ lerp: 0.09 })
    lenis.current = l
    setLenis(l)
    l.stop()
    l.on('scroll', ScrollTrigger.update)
    const raf = (t: number) => l.raf(t * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)
    return () => { gsap.ticker.remove(raf); setLenis(null); l.destroy() }
  }, [])

  // Posición del mouse para las tarjetas que se tiñen ([data-tint]).
  // Una sola medición por cuadro (no una por evento) para no forzar el layout en medio del scroll.
  useEffect(() => {
    let last: PointerEvent | null = null
    let raf = 0
    const apply = () => {
      raf = 0
      const e = last
      last = null
      if (!e) return
      const el = (e.target as Element | null)?.closest?.('[data-tint]') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--tx', `${e.clientX - r.left}px`)
      el.style.setProperty('--ty', `${e.clientY - r.top}px`)
    }
    const onMove = (e: PointerEvent) => {
      last = e
      raf ||= requestAnimationFrame(apply)
    }
    document.addEventListener('pointerover', onMove, { passive: true })
    document.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('pointerover', onMove)
      document.removeEventListener('pointermove', onMove)
    }
  }, [])

  const onReveal = useCallback(() => {
    setRevealed(true)
    lenis.current?.start()
    // Con las fuentes y el 3D ya cargados, se recalculan las secciones fijadas en el orden de la página
    requestAnimationFrame(() => { ScrollTrigger.sort(); ScrollTrigger.refresh() })
  }, [setRevealed])
  const onDone = useCallback(() => setLoading(false), [])

  return (
    <>
      {loading && <Loader onReveal={onReveal} onDone={onDone} />}
      <main>
        <Hero intro={intro} />
        <Handmade />
        <Materials />
        <Configurator />
        <Process />
        <Benefits />
        <Gallery />
        <Faq />
      </main>
      <Closing />
      {/* Arranca desde el principio: el cargador espera a que termine las fotos */}
      <ShotStudio />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Page />
    </StoreProvider>
  )
}
