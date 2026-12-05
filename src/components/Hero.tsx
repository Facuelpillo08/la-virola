import { useEffect, useRef, type FormEvent } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { MIN_PRICE, NAME_MAX, formatPrice } from '../catalog'
import { useStore } from '../state'
import { HeroScene } from '../three/HeroScene'
import { Nav } from './Nav'
import { Roll } from './Roll'

gsap.registerPlugin(useGSAP)


export function Hero({ intro }: { intro: { current: number } }) {
  const { config, setConfig, engrave, revealed } = useStore()
  const root = useRef<HTMLElement>(null)
  const typing = useRef<number | undefined>(undefined)

  // Entrada única del hero cuando sube la cortina
  useGSAP(() => {
    if (!revealed) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
    tl.to(intro, { current: 1, duration: reduced ? 0.01 : 2.2, ease: 'expo.out' }, 0)
      .from('[data-line] > span', { yPercent: 115, duration: reduced ? 0.01 : 1.4, stagger: 0.12 }, 0.05)
      .from('[data-fade]', { y: 18, opacity: 0, duration: reduced ? 0.01 : 1, stagger: 0.08 }, 0.45)
      .add(() => engrave(), reduced ? 0 : 1.1)
  }, { dependencies: [revealed], scope: root })

  useEffect(() => () => window.clearTimeout(typing.current), [])

  const onName = (value: string) => {
    setConfig({ name: value.slice(0, NAME_MAX) })
    window.clearTimeout(typing.current)
    typing.current = window.setTimeout(() => engrave(), 700)
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    window.clearTimeout(typing.current)
    engrave()
  }

  return (
    <section
      id="top"
      ref={root}
      className="relative h-svh min-h-[560px] overflow-hidden bg-salvia"
      // Visible detrás del cargador (no hidden): así Chrome ya lo dibujó una vez y no se traba al aparecer
      style={{ containerType: 'size' }}
      inert={!revealed}
    >
      <Nav />

      {/* Título gigante, detrás del mate */}
      <h1 className="pointer-events-none absolute inset-0 z-0 mx-auto max-w-[1440px] px-6 font-display font-medium leading-[0.9] tracking-[-0.025em] md:px-10">
        <span className="sr-only">Mates artesanales grabados con tu nombre, hechos en La Plata.</span>
        <span data-line aria-hidden="true" className="absolute left-6 top-[13%] block overflow-hidden pb-[0.08em] text-[clamp(2.6rem,min(13cqw,21cqh),15rem)] md:left-10 md:top-[11%]">
          <span className="block">Tu mate,</span>
        </span>
        <span data-line aria-hidden="true" className="absolute right-6 top-[61%] block overflow-hidden pb-[0.1em] text-right text-[clamp(2.6rem,min(13cqw,21cqh),15rem)] md:right-10 md:top-[65%]">
          <span className="block">con tu <em className="font-light not-italic text-cobre">nombre.</em></span>
        </span>
      </h1>

      {/* Mate 3D */}
      <div className="pointer-events-none absolute inset-0 z-10">
        <HeroScene intro={intro} />
      </div>

      {/* Pie del hero */}
      <div className="absolute inset-x-0 bottom-0 z-20 mx-auto grid max-w-[1440px] grid-cols-1 items-end gap-5 px-6 pb-6 md:grid-cols-[1fr_auto_1fr] md:px-10 md:pb-9">
        <p data-fade className="hidden max-w-[300px] text-[15px] leading-relaxed text-musgo-soft md:block">
          Calabaza, cuero o madera. Curados a mano y grabados con láser en nuestro taller de La Plata.
        </p>

        <form data-fade onSubmit={onSubmit} className="flex w-full items-center gap-2 rounded-full border border-musgo/15 bg-crema/95 p-1.5 shadow-[0_10px_40px_-12px_rgba(30,42,31,0.25)] md:w-[420px]">
          <label htmlFor="hero-name" className="sr-only">Escribí tu nombre para grabarlo</label>
          <input
            id="hero-name"
            value={config.name}
            onChange={(e) => onName(e.target.value)}
            maxLength={NAME_MAX}
            autoComplete="off"
            spellCheck={false}
            placeholder="Escribí tu nombre"
            className="min-w-[7rem] flex-1 bg-transparent px-4 py-3 text-lg font-semibold outline-none placeholder:text-musgo/40 rounded-full focus-visible:ring-2 focus-visible:ring-cobre-2"
          />
          <button type="submit" data-tint className="btn roll-host shrink-0 rounded-full bg-musgo px-5 py-3.5 text-sm font-bold text-crema">
            <Roll>Grabar nombre</Roll>
          </button>
        </form>

        <div data-fade className="hidden items-end justify-end gap-6 md:flex">
          <p className="text-right text-[15px] leading-snug text-musgo-soft">
            Desde <strong className="font-bold text-musgo">{formatPrice(MIN_PRICE)}</strong><br />Envíos a todo el país
          </p>
          <a href="#materiales" className="group grid size-14 place-items-center rounded-full border border-musgo/25 transition-colors hover:bg-musgo hover:text-crema" aria-label="Bajar a materiales">
            <svg viewBox="0 0 24 24" className="size-5 transition-transform duration-500 group-hover:translate-y-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 4v16m0 0-6-6m6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
      </div>
    </section>
  )
}
