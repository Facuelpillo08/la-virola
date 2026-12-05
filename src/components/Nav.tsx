import { memo } from 'react'
import { Roll } from './Roll'

const LINKS = [
  { href: '#materiales', label: 'Materiales' },
  { href: '#configurador', label: 'Diseñador' },
  { href: '#proceso', label: 'Proceso' },
  { href: '#preguntas', label: 'Preguntas' },
]

export const Nav = memo(function Nav() {
  return (
    <header data-fade className="absolute inset-x-0 top-0 z-30">
      <nav className="mx-auto flex h-20 max-w-[1440px] items-center justify-between px-6 md:px-10" aria-label="Principal">
        <a href="#top" className="flex items-center gap-2.5" aria-label="La Virola, inicio">
          <span className="grid size-9 place-items-center rounded-full bg-musgo text-crema">
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
              <path d="M6 9h12v1.5c0 4.5-2 9.5-6 9.5s-6-5-6-9.5z" fill="#A9C08C" />
              <rect x="5.5" y="6.5" width="13" height="3" rx="1" fill="#E8EEE2" />
            </svg>
          </span>
          <span className="whitespace-nowrap font-display text-[1.5rem] font-medium leading-none tracking-tight">La Virola</span>
        </a>
        <ul className="hidden items-center gap-9 text-[15px] font-semibold md:flex">
          {LINKS.map((l) => (
            <li key={l.href}><a className="roll-host roll-slide py-1" href={l.href}><Roll>{l.label}</Roll></a></li>
          ))}
        </ul>
        <a href="#configurador" data-tint className="btn roll-host hidden rounded-full bg-musgo px-5 py-3 text-sm font-bold min-[380px]:inline-block text-crema">
          <Roll>Diseñá tu mate</Roll>
        </a>
      </nav>
    </header>
  )
})
