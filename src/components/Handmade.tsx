import { memo } from 'react'
import type { Config } from '../catalog'
import { MateImage } from './MateImage'
import { RevealWords } from './RevealWords'

const MAIN: Config = { shape: 'imperial', material: 'calabaza', metal: 'alpaca', font: 'script', bombilla: 'pico', name: 'Lucía' }

const FACTS = [
  { n: '48 h', t: 'de curado antes de forrar' },
  { n: '1 día', t: 'para grabar y despachar' },
  { n: '3 a 5 días', t: 'hasta tu casa' },
]

export const Handmade = memo(function Handmade() {
  return (
    <section id="taller" className="bg-crema">
      <div className="mx-auto grid min-h-svh max-w-[1440px] grid-cols-1 items-center gap-10 px-6 py-24 md:grid-cols-12 md:gap-8 md:px-10 md:py-28">
        {/* Mates 3D */}
        <div className="relative md:col-span-6">
          <figure className="group relative h-[min(74svh,720px)] overflow-hidden rounded-[28px] bg-[radial-gradient(ellipse_at_50%_42%,var(--color-salvia),var(--color-salvia-2)_72%)]">
            <MateImage config={MAIN} alt="Mate imperial de calabaza con virola de alpaca y el nombre Lucía grabado" />
          </figure>
          <figure className="group absolute -bottom-8 -right-4 hidden aspect-square w-[42%] overflow-hidden rounded-[22px] border-[6px] border-crema bg-[radial-gradient(circle_at_50%_45%,var(--color-salvia),var(--color-salvia-2)_78%)] shadow-[0_30px_60px_-20px_rgba(30,42,31,0.35)] md:block lg:-right-10">
            <MateImage config={MAIN} view="close" alt="Primer plano de la virola de alpaca con el nombre Lucía grabado en cursiva" className="object-cover" />
          </figure>
        </div>

        {/* Texto */}
        <div className="md:col-span-5 md:col-start-8">
          <p className="mb-6 text-sm font-bold uppercase tracking-[0.16em] text-cobre-2">El taller</p>
          <RevealWords
            as="h2"
            text="Hecho a mano en La Plata."
            className="block font-display text-[clamp(3rem,6.2vw,6rem)] font-medium leading-[0.92] tracking-[-0.025em]"
          />
          <p className="mt-8 max-w-[480px] text-lg leading-relaxed text-musgo-soft">
            Somos un taller chico de barrio. Elegimos cada calabaza, la curamos, la forramos y le ponemos la virola a mano.
            Tu nombre lo grabamos con láser el mismo día que entra el pedido.
          </p>
          <dl className="mt-12 grid grid-cols-3 gap-4 border-t border-musgo/15 pt-8">
            {FACTS.map((f) => (
              <div key={f.n}>
                <dt className="font-display text-[clamp(1.8rem,2.6vw,2.6rem)] font-medium leading-none tracking-[-0.02em]">{f.n}</dt>
                <dd className="mt-2 text-sm leading-snug text-musgo-soft">{f.t}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
})
