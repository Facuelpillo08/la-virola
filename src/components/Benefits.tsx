import { memo, useRef, type CSSProperties, type ReactNode } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { MIN_PRICE, formatPrice, type Config } from '../catalog'
import { MateImage } from './MateImage'
import { RevealWords } from './RevealWords'

const GIFT: Config = { shape: 'torpedo', material: 'cueroCrudo', metal: 'bronce', font: 'serif', bombilla: 'pico', name: 'Para vos' }

gsap.registerPlugin(ScrollTrigger, useGSAP)

const icon = 'size-7 shrink-0'
const Truck = () => (
  <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3.5 3.5v2.5h-7.5" /><circle cx="7" cy="17" r="1.8" /><circle cx="17.5" cy="17" r="1.8" />
  </svg>
)
const Shield = () => (
  <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" />
  </svg>
)
const Leaf = () => (
  <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" /><path d="M5 19l7-7" />
  </svg>
)
const Arrow = () => (
  <svg viewBox="0 0 24 24" className="size-6 transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:translate-x-1 group-hover:-translate-y-1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17L17 7M9 7h8v8" />
  </svg>
)

/** Tarjeta que se tiñe desde donde entra el mouse */
function Card({ className = '', tint, children }: { className?: string; tint?: string; children: ReactNode }) {
  return (
    <article
      data-tint
      data-card
      className={`group flex flex-col justify-between rounded-[28px] p-7 md:p-8 ${className}`}
      style={tint ? ({ '--tint': tint } as CSSProperties) : undefined}
    >
      {children}
    </article>
  )
}

const soft = 'text-musgo-soft transition-colors duration-500 group-hover:text-crema/75'

export const Benefits = memo(function Benefits() {
  const root = useRef<HTMLElement>(null)

  // Las tarjetas suben una tras otra la primera vez que se ven
  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from('[data-card]', {
      y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08,
      scrollTrigger: { trigger: '[data-grid]', start: 'top 80%', once: true },
    })
  }, { scope: root })

  return (
    <section id="beneficios" ref={root} className="bg-salvia px-6 py-20 md:px-10 md:py-20">
      <div className="mx-auto max-w-[1440px]">
        <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <div>
            <p className="mb-5 text-sm font-bold uppercase tracking-[0.16em] text-cobre-2">Por qué La Virola</p>
            <RevealWords as="h2" text="Todo lo que viene con tu mate." className="block font-display text-[clamp(2.8rem,5vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.025em]" />
          </div>
        </header>

        <div data-grid className="mt-12 grid gap-4 md:grid-cols-12 md:grid-rows-[repeat(2,minmax(250px,1fr))] lg:h-[min(64svh,600px)]">
          {/* Para regalo: con foto */}
          <article data-card className="group flex flex-col overflow-hidden rounded-[28px] bg-[radial-gradient(ellipse_at_50%_35%,#ffffff,var(--color-crema)_75%)] md:col-span-5 md:row-span-2">
            <div className="relative h-[340px] md:h-auto md:min-h-0 md:flex-1">
              <MateImage config={GIFT} alt="Mate torpedo de cuero crudo con virola de bronce y la frase Para vos grabada" />
            </div>
            <div className="p-7 pt-4 md:p-8 md:pt-4">
              <span className="inline-block rounded-full bg-cobre px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-crema">Para regalo</span>
              <h3 className="mt-4 font-display text-[2.2rem] font-medium leading-none tracking-[-0.02em]">Llega listo para regalar.</h3>
              <p className="mt-3 max-w-[340px] leading-relaxed text-musgo-soft">
                Va en caja de cartón con papel de seda y, si querés, una tarjeta escrita a mano.
              </p>
            </div>
          </article>

          {/* Envío */}
          <Card className="bg-crema md:col-span-4">
            <div className="flex items-start justify-between">
              <Truck />
              <span className={`text-sm font-bold ${soft}`}>Envíos</span>
            </div>
            <div className="mt-10">
              <p className="font-display text-[clamp(2.6rem,4vw,3.6rem)] font-medium leading-none tracking-[-0.025em] text-cobre">3 a 5 días</p>
              <p className={`mt-3 max-w-[320px] leading-relaxed ${soft}`}>Despachamos a todo el país desde La Plata. También podés retirarlo en el taller.</p>
            </div>
          </Card>

          {/* Garantía */}
          <Card className="bg-crema md:col-span-3" tint="var(--color-cobre-2)">
            <div className="flex items-start justify-between">
              <Shield />
              <span className={`text-sm font-bold ${soft}`}>Garantía</span>
            </div>
            <div className="mt-10">
              <p className="font-display text-[clamp(2.6rem,4vw,3.6rem)] font-medium leading-none tracking-[-0.025em]" data-assumed>6 meses</p>
              <p className={`mt-3 leading-relaxed ${soft}`}>Si se afloja la virola o se despega el forro, lo arreglamos sin cargo.</p>
            </div>
          </Card>

          {/* Curado */}
          <Card className="bg-crema md:col-span-4">
            <div className="flex items-start justify-between">
              <Leaf />
              <span className={`text-sm font-bold ${soft}`}>Incluido</span>
            </div>
            <div className="mt-10">
              <p className="font-display text-[clamp(2.6rem,4vw,3.6rem)] font-medium leading-none tracking-[-0.025em] text-cobre">Curado</p>
              <p className={`mt-3 max-w-[320px] leading-relaxed ${soft}`}>Te llega listo para cebar: lo abrís, le ponés yerba y arrancás.</p>
            </div>
          </Card>

          {/* Llamado al diseñador */}
          <a
            href="#configurador"
            data-tint
            data-card
            className="group flex flex-col justify-between rounded-[28px] bg-musgo p-7 text-crema md:col-span-3 md:p-8"
            style={{ '--tint': 'var(--color-cobre)' } as CSSProperties}
          >
            <div className="flex justify-end"><Arrow /></div>
            <div className="mt-10">
              <p className="font-display text-[clamp(2.2rem,3.2vw,3rem)] font-medium leading-[0.95] tracking-[-0.02em]">Diseñá el tuyo.</p>
              <p className="mt-3 text-crema/70">Desde {formatPrice(MIN_PRICE)}, con tu nombre.</p>
            </div>
          </a>
        </div>
      </div>
    </section>
  )
})
