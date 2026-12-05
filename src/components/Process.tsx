import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ProcessScene } from '../three/ProcessScene'
import { useIsDesktop } from '../useIsDesktop'
import { RevealWords } from './RevealWords'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const STEPS = [
  { title: 'Curado', short: 'Curado', text: 'Elegimos cada calabaza a mano y la curamos 48 horas con yerba, para que no se agriete ni amargue el primer mate.' },
  { title: 'Forrado', short: 'Forrado', text: 'Cortamos el cuero a medida y lo cosemos con hilo encerado. Si elegiste madera, la torneamos y le damos el lustre.' },
  { title: 'Virola', short: 'Virola', text: 'Ajustamos la virola de acero, alpaca o bronce en la boca del mate y pulimos el metal hasta que brille parejo.' },
  { title: 'Grabado láser', short: 'Grabado', text: 'Tu nombre entra al láser el mismo día del pedido. Queda marcado en el metal y no se borra con el uso.' },
]

const LABEL = 'Mate en 3D que muestra cada paso: la calabaza curada, el forro, la virola y el grabado láser del nombre'
const STAGE = 'bg-[radial-gradient(circle_at_50%_42%,var(--color-salvia),var(--color-salvia-2)_75%)]'

export function Process() {
  const desktop = useIsDesktop()
  const root = useRef<HTMLElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const [nonce, setNonce] = useState(0)

  // Al llegar al último paso, el láser graba otra vez
  useEffect(() => { if (step === 3) setNonce((n) => n + 1) }, [step])

  // Escritorio: la sección queda fija y el scroll recorre los 4 pasos
  useGSAP(() => {
    if (!desktop) return
    const bars = gsap.utils.toArray<HTMLElement>('[data-bar]')
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: root.current,
        start: 'top top',
        end: '+=300%',
        pin: pin.current,
        scrub: 0.5,
        anticipatePin: 1,
        onUpdate: (self) => {
          const s = Math.min(3, Math.floor(self.progress * 4 * 0.999))
          setStep((p) => (p === s ? p : s))
        },
      },
    })
    bars.forEach((b, i) => tl.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: 1 }, i))
  }, { dependencies: [desktop], scope: root, revertOnUpdate: true })

  // Celular: el paso activo es el que cruza el centro de la pantalla
  useEffect(() => {
    if (desktop) return
    const items = root.current?.querySelectorAll<HTMLElement>('[data-step]')
    if (!items?.length) return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.step))
    }, { rootMargin: '-55% 0px -40% 0px' })
    items.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [desktop])

  // ---------- Celular: el mate queda arriba y los pasos pasan por debajo ----------
  if (!desktop) {
    return (
      <section key="mobile" id="proceso" ref={root} className="bg-musgo px-6 pt-20 pb-24 text-crema">
        <p className="mb-5 text-sm font-bold uppercase tracking-[0.16em] text-yerba-2">Proceso</p>
        <RevealWords as="h2" text="De la calabaza a tu nombre." className="block font-display text-5xl font-medium leading-[0.95] tracking-[-0.025em]" />
        <div className="relative mt-10">
          <div className={`sticky top-4 z-10 h-[42svh] overflow-hidden rounded-[24px] ${STAGE}`}>
            <ProcessScene step={step} nonce={nonce} label={LABEL} />
          </div>
          <ol className="relative">
            {STEPS.map((s, i) => (
              <li key={s.title} data-step={i} className="flex min-h-[55svh] flex-col justify-center py-10">
                <div className="flex items-baseline gap-4">
                  <span className="font-display text-lg font-medium text-cobre tabular-nums">0{i + 1}</span>
                  <h3 className="font-display text-3xl font-medium tracking-[-0.02em]">{s.title}</h3>
                </div>
                <p className="mt-3 text-[17px] leading-relaxed text-crema/70">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    )
  }

  // ---------- Escritorio ----------
  return (
    <section key="desktop" id="proceso" ref={root} className="bg-musgo text-crema">
      <div ref={pin} className="mx-auto grid h-svh max-w-[1440px] grid-cols-12 gap-8 px-10 py-10">
        <div className="col-span-5 flex flex-col justify-between py-4">
          <div>
            <p className="mb-5 text-sm font-bold uppercase tracking-[0.16em] text-yerba-2">Proceso</p>
            <RevealWords as="h2" text="De la calabaza a tu nombre." className="block max-w-[520px] font-display text-[clamp(3rem,5vw,5rem)] font-medium leading-[0.92] tracking-[-0.025em]" />
          </div>

          {/* Texto del paso activo */}
          <div className="relative h-[230px]" aria-live="polite">
            {STEPS.map((s, i) => (
              <div
                key={s.title}
                aria-hidden={i !== step}
                className={`absolute inset-x-0 bottom-0 transition-[opacity,transform] duration-700 ease-[var(--ease-out-expo)] ${
                  i === step ? 'translate-y-0 opacity-100' : i < step ? '-translate-y-6 opacity-0' : 'translate-y-6 opacity-0'
                }`}
              >
                <span className="font-display text-[6.5rem] font-light leading-none tracking-[-0.025em] text-cobre tabular-nums">0{i + 1}</span>
                <h3 className="mt-2 font-display text-[2.6rem] font-medium leading-none tracking-[-0.02em]">{s.title}</h3>
                <p className="mt-4 max-w-[440px] text-[17px] leading-relaxed text-crema/70">{s.text}</p>
              </div>
            ))}
          </div>

          {/* Avance */}
          <ol className="grid grid-cols-4 gap-3" aria-label="Pasos">
            {STEPS.map((s, i) => (
              <li key={s.title} aria-current={i === step ? 'step' : undefined}>
                <span className="block h-[2px] overflow-hidden bg-crema/15">
                  <span data-bar className="block h-full origin-left scale-x-0 bg-cobre" />
                </span>
                <span className={`mt-3 block text-sm font-bold transition-colors duration-500 ${i <= step ? 'text-crema' : 'text-crema/40'}`}>{s.short}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className={`relative col-span-7 col-start-6 overflow-hidden rounded-[32px] ${STAGE}`}>
          <ProcessScene step={step} nonce={nonce} label={LABEL} />
        </div>
      </div>
    </section>
  )
}
