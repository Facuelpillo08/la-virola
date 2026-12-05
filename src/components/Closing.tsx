import { memo, useRef } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { FONTS } from '../catalog'
import { useConfigField } from '../state'
import { Roll } from './Roll'

gsap.registerPlugin(ScrollTrigger, useGSAP)

const LINKS = [
  { href: '#materiales', label: 'Materiales' },
  { href: '#configurador', label: 'Diseñador' },
  { href: '#proceso', label: 'Proceso' },
  { href: '#galeria', label: 'Galería' },
  { href: '#preguntas', label: 'Preguntas' },
]


/**
 * El nombre gigante de fondo. Es lo único del pie que depende de lo que se escribe,
 * así que va aparte: tipear el nombre no vuelve a renderizar todo el pie.
 */
const BigName = memo(function BigName() {
  const rawName = useConfigField('name')
  const fontKey = useConfigField('font')
  const name = rawName.trim() || 'Tu nombre'
  const font = FONTS[fontKey]
  return (
    <p
      data-big-name
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none whitespace-nowrap text-center leading-none text-cobre/20"
      style={{
        fontFamily: font.css,
        fontStyle: fontKey === 'serif' ? 'italic' : undefined,
        fontWeight: fontKey === 'serif' ? 700 : 400,
        fontSize: 'clamp(9rem, 30vw, 30rem)',
        textTransform: fontKey === 'block' ? 'uppercase' : undefined,
      }}
    >
      {name}
    </p>
  )
})

/** Cierre con el nombre que eligió la persona, y pie de página */
export const Closing = memo(function Closing() {
  const root = useRef<HTMLElement>(null)

  // El nombre gigante se desplaza apenas con el scroll
  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.fromTo('[data-big-name]', { xPercent: 8 }, {
      xPercent: -8, ease: 'none', force3D: true,
      scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true },
    })
    gsap.from('[data-close-line] > span', {
      yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.1,
      scrollTrigger: { trigger: root.current, start: 'top 70%', once: true },
    })
  }, { scope: root })

  return (
    <footer ref={root} className="overflow-hidden bg-musgo text-crema">
      {/* Cierre */}
      <div className="relative mx-auto flex min-h-svh max-w-[1440px] flex-col justify-center px-6 py-24 md:px-10">
        <BigName />

        <div className="relative">
          <h2 className="font-display text-[clamp(3.2rem,9vw,9rem)] font-medium leading-[0.9] tracking-[-0.025em]">
            <span data-close-line className="block overflow-hidden pb-[0.06em]"><span className="block">Un mate que</span></span>
            <span data-close-line className="block overflow-hidden pb-[0.08em]"><span className="block">dice <em className="font-light not-italic text-cobre">tu nombre.</em></span></span>
          </h2>
          <div className="mt-12 flex flex-wrap items-center gap-4">
            <a href="#configurador" data-tint className="btn roll-host rounded-full bg-crema px-7 py-4 text-[15px] font-bold text-musgo">
              <Roll>Diseñá tu mate</Roll>
            </a>
            <a href="#galeria" className="nav-link roll-host px-2 py-1 text-[15px] font-bold">
              <Roll>Ver la galería</Roll>
            </a>
          </div>
        </div>
      </div>

      {/* Pie */}
      <div className="border-t border-crema/10">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-6 py-14 md:grid-cols-12 md:px-10">
          <div className="md:col-span-5">
            <p className="font-display text-[2rem] font-medium leading-none tracking-tight">La Virola</p>
            <p className="mt-4 max-w-[340px] leading-relaxed text-crema/60">
              Mates artesanales grabados con tu nombre. Taller en La Plata, envíos a todo el país.
            </p>
          </div>
          <nav aria-label="Secciones" className="md:col-span-3 md:col-start-7">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-yerba-2">Secciones</p>
            <ul className="mt-5 grid gap-2.5">
              {LINKS.map((l) => (
                <li key={l.href}><a href={l.href} className="nav-link roll-host text-crema/80 hover:text-crema"><Roll>{l.label}</Roll></a></li>
              ))}
            </ul>
          </nav>
          <div className="md:col-span-3">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-yerba-2">Contacto</p>
            <ul className="mt-5 grid gap-2.5 text-crema/80">
              {/* Datos de ejemplo: reemplazar por los del taller */}
              <li><a href="mailto:hola@lavirola.example" className="nav-link roll-host"><Roll>hola@lavirola.example</Roll></a></li>
              <li>Taller en La Plata</li>
              <li>Lunes a viernes, de 9 a 18</li>
            </ul>
          </div>
        </div>

        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 border-t border-crema/10 px-6 py-6 text-xs leading-relaxed text-crema/50 md:flex-row md:items-start md:justify-between md:px-10">
          <p>© {new Date().getFullYear()} La Virola</p>
          <p className="md:text-right">
            Todos los mates son modelos 3D propios. Texturas de{' '}
            <a href="https://polyhaven.com" target="_blank" rel="noreferrer" className="underline decoration-crema/30 underline-offset-2 hover:text-crema">Poly Haven</a> (CC0).
          </p>
        </div>
      </div>
    </footer>
  )
})
