import { MateImage } from './MateImage'
import { memo, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { BOMBILLAS, FONTS, MATERIALS, METALS, SHAPES, formatPrice, totalPrice, type Config } from '../catalog'
import { useActions } from '../state'
import { RevealWords } from './RevealWords'
import { Roll } from './Roll'
import { scrollToId } from '../scroll'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const PRESETS: { title: string; config: Config }[] = [
  { title: 'El clásico', config: { shape: 'imperial', material: 'calabaza', metal: 'alpaca', font: 'script', bombilla: 'pico', name: 'Lucía' } },
  { title: 'Camionero negro', config: { shape: 'camionero', material: 'cueroNegro', metal: 'bronce', font: 'block', bombilla: 'recta', name: 'Tomás' } },
  { title: 'Torpedo de algarrobo', config: { shape: 'torpedo', material: 'algarrobo', metal: 'acero', font: 'serif', bombilla: 'pico', name: 'Abuela' } },
  { title: 'Verde campo', config: { shape: 'imperial', material: 'cueroVerde', metal: 'bronce', font: 'script', bombilla: 'pico', name: 'Martín' } },
  { title: 'Quebracho', config: { shape: 'camionero', material: 'quebracho', metal: 'alpaca', font: 'serif', bombilla: 'recta', name: 'Sofi' } },
  { title: 'Cuero crudo', config: { shape: 'torpedo', material: 'cueroCrudo', metal: 'acero', font: 'block', bombilla: 'pico', name: 'Juan' } },
]

const specs = (c: Config) =>
  `${SHAPES[c.shape].label} · ${MATERIALS[c.material].label} · Virola de ${METALS[c.metal].label.toLowerCase()} · ${BOMBILLAS[c.bombilla].label} · Letra ${FONTS[c.font].label.toLowerCase()}`

export const Gallery = memo(function Gallery() {
  const { setConfig, engrave } = useActions()
  const root = useRef<HTMLElement>(null)

  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from('[data-tile]', {
      y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.07,
      scrollTrigger: { trigger: '[data-tiles]', start: 'top 82%', once: true },
    })
  }, { scope: root })

  const load = (c: Config) => {
    setConfig(c)
    scrollToId('configurador')
    window.setTimeout(engrave, 900)
  }

  return (
    <section id="galeria" ref={root} className="bg-crema px-6 py-20 md:px-10 md:py-24">

      <div className="mx-auto max-w-[1440px]">
        <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <p className="mb-5 text-sm font-bold uppercase tracking-[0.16em] text-cobre-2">Galería</p>
            <RevealWords as="h2" text="Algunos que ya salieron del taller." className="block max-w-[820px] font-display text-[clamp(2.8rem,5vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.025em]" />
          </div>
          <p className="max-w-[320px] text-[15px] leading-relaxed text-musgo-soft">
            Tocá el que te guste y se carga en el diseñador para que lo cambies a tu gusto.
          </p>
        </header>

        <ul data-tiles className="mt-12 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {PRESETS.map((p) => (
            <li key={p.title} data-tile>
              <button
                type="button"
                onClick={() => load(p.config)}
                className="roll-host group block w-full text-left transition-transform duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-0.5"
                aria-label={`${p.title}: cargar en el diseñador`}
              >
                <span className="relative block aspect-square overflow-hidden rounded-[28px] bg-[radial-gradient(circle_at_50%_40%,var(--color-salvia),var(--color-salvia-2)_78%)]">
                  <MateImage config={p.config} alt={`Mate ${p.title.toLowerCase()} con el nombre ${p.config.name} grabado`} />
                  <span className="absolute right-4 top-4 rounded-full bg-crema/85 px-3 py-1.5 text-sm font-bold">
                    {formatPrice(totalPrice(p.config))}
                  </span>
                </span>
                <span className="mt-5 flex items-start justify-between gap-4">
                  <span className="min-w-0">
                    <span className="block font-display text-[1.7rem] font-medium leading-none tracking-[-0.02em]">{p.title}</span>
                    <span className="mt-2 block text-sm leading-snug text-musgo-soft">{specs(p.config)}</span>
                  </span>
                  <span className="mt-1 shrink-0 text-sm font-bold">
                    <Roll>Personalizar</Roll>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
})
