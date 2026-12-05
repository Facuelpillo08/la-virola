import { memo, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import type { Config, MaterialKey } from '../catalog'
import { getConfig, useActions } from '../state'
import { scrollToId } from '../scroll'
import { MateImage } from './MateImage'
import { Roll } from './Roll'

gsap.registerPlugin(ScrollTrigger, useGSAP)

type Story = {
  id: string
  name: string
  lead: string
  facts: { label: string; text: string }[]
  /** Material que se carga en el diseñador */
  pick: MaterialKey
  /** Mate del que sale la macro */
  shot: Config
  cta: string
}

const base = { metal: 'alpaca', font: 'script', bombilla: 'recta', name: '' } as const

const STORIES: Story[] = [
  {
    id: 'calabaza',
    name: 'Calabaza',
    lead: 'La de siempre. Calabaza curada a mano, con su veta y sus marcas: no hay dos iguales.',
    facts: [
      { label: 'Con el uso', text: 'Se cura con la yerba y cada mate sale más rico. Por dentro se va oscureciendo.' },
      { label: 'Cuidado', text: 'Vaciala después de usarla y dejala secar boca abajo. Nunca con detergente.' },
      { label: 'En la mano', text: 'Liviana y tibia. Es la que más se siente natural.' },
    ],
    pick: 'calabaza',
    shot: { ...base, shape: 'imperial', material: 'calabaza' },
    cta: 'Diseñá uno de calabaza',
  },
  {
    id: 'cuero',
    name: 'Cuero',
    lead: 'Calabaza forrada en cuero vacuno y cosida a mano. Viene en marrón, negro, verde y crudo.',
    facts: [
      { label: 'Con el uso', text: 'Se ablanda y toma brillo donde lo agarrás. Con los años queda más lindo.' },
      { label: 'Cuidado', text: 'Por dentro, igual que la calabaza. Por fuera, un trapo apenas húmedo.' },
      { label: 'En la mano', text: 'Firme y un poco más pesado. Aguanta golpes y viajes en el bolso.' },
    ],
    pick: 'cueroMarron',
    shot: { ...base, shape: 'imperial', material: 'cueroMarron' },
    cta: 'Diseñá uno de cuero',
  },
  {
    id: 'madera',
    name: 'Madera',
    lead: 'Algarrobo o quebracho torneados en una sola pieza, con la veta a la vista.',
    facts: [
      { label: 'Con el uso', text: 'Toma el color de la yerba y el lustre se vuelve más profundo.' },
      { label: 'Cuidado', text: 'Enjuagala con agua tibia y secala enseguida. Que no pase la noche mojada.' },
      { label: 'En la mano', text: 'Sólida y pesada. Se nota que está hecha para durar.' },
    ],
    pick: 'algarrobo',
    shot: { ...base, shape: 'camionero', material: 'algarrobo' },
    cta: 'Diseñá uno de madera',
  },
]

export const Materials = memo(function Materials() {
  const { setConfig } = useActions()
  const root = useRef<HTMLElement>(null)

  // La macro se descubre de abajo hacia arriba cuando entra el bloque (una sola vez).
  // En vez de animar clip-path (repinta en cada cuadro), una tapa del color de la sección
  // se encoge desde abajo con transform: se ve igual y la anima el compositor.
  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.utils.toArray<HTMLElement>('[data-macro]').forEach((el) => {
      const st = { trigger: el, start: 'top 80%', once: true }
      const cover = el.querySelector<HTMLElement>('[data-macro-cover]')
      if (cover) gsap.fromTo(cover, { scaleY: 1 }, { scaleY: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: st })
      gsap.fromTo(el.firstElementChild, { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: { ...st } })
    })
  }, { scope: root })

  const choose = (s: Story) => {
    const config = getConfig()
    // Si ya eligió un cuero o una madera, se respeta el color; si no, el primero de la familia
    const same = (s.id === 'cuero' && config.material.startsWith('cuero')) ||
      (s.id === 'madera' && (config.material === 'algarrobo' || config.material === 'quebracho'))
    if (!same) setConfig({ material: s.pick })
    scrollToId('configurador')
  }

  return (
    <section id="materiales" ref={root} className="bg-salvia px-6 py-20 md:px-10 md:py-28">
      <div className="mx-auto max-w-[1440px]">
        <header className="max-w-[760px]">
          <h2 className="font-display text-[clamp(2.8rem,5vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.025em]">De qué está hecho.</h2>
          <p className="mt-6 max-w-[460px] text-[17px] leading-relaxed text-musgo-soft">
            Los tres se curan, se lavan y envejecen distinto. Esto es lo que conviene saber antes de elegir.
          </p>
        </header>

        <div className="mt-16 grid gap-24 md:mt-24 md:gap-36">
          {STORIES.map((s, i) => {
            const flip = i % 2 === 1
            return (
              <article key={s.id} aria-labelledby={`mat-${s.id}`} className="grid items-center gap-10 md:grid-cols-12 md:gap-8">
                <figure
                  data-macro
                  className={`relative aspect-[4/5] overflow-hidden rounded-[28px] bg-salvia-2 md:col-span-6 ${flip ? 'md:col-start-7 md:row-start-1' : ''}`}
                >
                  <div className="absolute inset-0">
                    <MateImage config={s.shot} view="macro" className="object-cover" alt={`Primer plano de un mate de ${s.name.toLowerCase()}`} />
                  </div>
                  {/* Tapa del revelado: mismo color que el fondo de la sección (bg-salvia) */}
                  <div data-macro-cover aria-hidden="true" className="pointer-events-none absolute inset-0 origin-top bg-salvia [transform:scaleY(0)]" />
                </figure>

                <div className={`md:col-span-5 ${flip ? 'md:col-start-1 md:row-start-1' : 'md:col-start-8'}`}>
                  <h3 id={`mat-${s.id}`} className="font-display text-[clamp(3.6rem,7.5vw,7rem)] font-medium leading-[0.9] tracking-[-0.025em]">
                    {s.name}
                  </h3>
                  <p className="mt-6 max-w-[440px] text-[18px] leading-relaxed">{s.lead}</p>

                  <dl className="mt-10 max-w-[480px] border-t border-musgo/15">
                    {s.facts.map((f) => (
                      <div key={f.label} className="grid gap-1 border-b border-musgo/15 py-4 sm:grid-cols-[8.5rem_1fr] sm:gap-6">
                        <dt className="font-bold">{f.label}</dt>
                        <dd className="leading-relaxed text-musgo-soft">{f.text}</dd>
                      </div>
                    ))}
                  </dl>

                  <button type="button" onClick={() => choose(s)} className="nav-link roll-host mt-8 py-1 text-[15px] font-bold">
                    <Roll>{s.cta}</Roll>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
})
