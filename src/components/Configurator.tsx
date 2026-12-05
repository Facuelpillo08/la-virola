import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useIsDesktop } from '../useIsDesktop'
import {
  BOMBILLAS, ENGRAVE_PRICE, FONTS, MATERIALS, METALS, NAME_MAX, SHAPES,
  formatPrice, totalPrice,
  type BombillaKey, type Config, type FontKey, type MaterialKey, type MetalKey, type ShapeKey,
} from '../catalog'
import { useStore } from '../state'
import { MATERIAL_SWATCH, METAL_SWATCH } from '../swatches'
import { ConfigScene } from '../three/ConfigScene'
import { RevealWords } from './RevealWords'
import { Roll } from './Roll'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const TABS = [
  { id: 'forma', label: 'Forma' },
  { id: 'material', label: 'Material' },
  { id: 'virola', label: 'Virola' },
  { id: 'grabado', label: 'Grabado' },
  { id: 'bombilla', label: 'Bombilla' },
] as const
type TabId = (typeof TABS)[number]['id']

const delta = (n: number) => (n ? `+${formatPrice(n)}` : 'Incluido')
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]

/** Silueta del mate dibujada con los mismos puntos que usa el modelo 3D */
function ShapeIcon({ shape }: { shape: ShapeKey }) {
  const s = SHAPES[shape]
  const k = 15, cx = 24, base = 44
  const top = s.pts[s.pts.length - 1]
  const right = s.pts.map(([r, y]) => `${(cx + r * k).toFixed(1)},${(base - y * k).toFixed(1)}`)
  const left = [...s.pts].reverse().map(([r, y]) => `${(cx - r * k).toFixed(1)},${(base - y * k).toFixed(1)}`)
  const vy = base - (top[1] + s.vh - 0.07) * k
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
      <polygon points={[...right, ...left].join(' ')} fill="currentColor" opacity="0.85" />
      <rect x={cx - s.vr * k} y={vy} width={s.vr * k * 2} height={s.vh * k} rx="1.5" fill="currentColor" />
    </svg>
  )
}

function BombillaIcon({ kind }: { kind: BombillaKey }) {
  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      {kind === 'pico'
        ? <path d="M14 44 C16 28 19 16 26 10 C30 7 35 6 40 6" />
        : <path d="M16 44 L32 6" />}
    </svg>
  )
}

/** Botón de opción del dock */
function Option({ active, onClick, children, label }: { active: boolean; onClick: () => void; children: ReactNode; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={label}
      onClick={onClick}
      className="group flex shrink-0 flex-col items-center gap-1.5 rounded-2xl px-3 py-2.5 text-center transition-[background-color,color,transform] duration-300 hover:-translate-y-0.5 hover:bg-musgo/5 aria-checked:bg-musgo aria-checked:text-crema"
    >
      {children}
    </button>
  )
}

function Swatch({ bg }: { bg: string }) {
  return (
    <span
      className="size-11 rounded-full bg-cover bg-center shadow-[inset_0_0_0_1px_rgba(0,0,0,.12)] transition-transform duration-300 group-hover:scale-105 group-aria-checked:shadow-[0_0_0_2px_var(--color-crema)]"
      style={{ backgroundImage: bg }}
    />
  )
}

function Caption({ title, sub }: { title: string; sub: string }) {
  return (
    <span className="leading-tight">
      <span className="block whitespace-nowrap text-[13px] font-bold">{title}</span>
      <span className="block whitespace-nowrap text-xs opacity-70">{sub}</span>
    </span>
  )
}

function Panel({ tab, config, setConfig, onName, onEngrave }: {
  tab: TabId
  config: Config
  setConfig: (p: Partial<Config>) => void
  onName: (v: string) => void
  onEngrave: (e: FormEvent) => void
}) {
  const group = (label: string, children: ReactNode) => (
    <div role="radiogroup" aria-label={label} className="flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {children}
    </div>
  )

  switch (tab) {
    case 'forma':
      return group('Forma del mate', keys(SHAPES).map((k) => (
        <Option key={k} active={config.shape === k} onClick={() => setConfig({ shape: k })} label={`${SHAPES[k].label}, ${formatPrice(SHAPES[k].price)}`}>
          <ShapeIcon shape={k} />
          <Caption title={SHAPES[k].label} sub={formatPrice(SHAPES[k].price)} />
        </Option>
      )))
    case 'material':
      return group('Material', keys(MATERIALS).map((k: MaterialKey) => (
        <Option key={k} active={config.material === k} onClick={() => setConfig({ material: k })} label={`${MATERIALS[k].label}, ${delta(MATERIALS[k].price)}`}>
          <Swatch bg={MATERIAL_SWATCH[k]} />
          <Caption title={MATERIALS[k].label} sub={delta(MATERIALS[k].price)} />
        </Option>
      )))
    case 'virola':
      return group('Metal de la virola', keys(METALS).map((k: MetalKey) => (
        <Option key={k} active={config.metal === k} onClick={() => setConfig({ metal: k })} label={`${METALS[k].label}, ${delta(METALS[k].price)}`}>
          <Swatch bg={METAL_SWATCH[k]} />
          <Caption title={METALS[k].label} sub={delta(METALS[k].price)} />
        </Option>
      )))
    case 'bombilla':
      return group('Bombilla', keys(BOMBILLAS).map((k: BombillaKey) => (
        <Option key={k} active={config.bombilla === k} onClick={() => setConfig({ bombilla: k })} label={`${BOMBILLAS[k].label}, ${delta(BOMBILLAS[k].price)}`}>
          <BombillaIcon kind={k} />
          <Caption title={BOMBILLAS[k].label} sub={delta(BOMBILLAS[k].price)} />
        </Option>
      )))
    case 'grabado':
      return (
        <form onSubmit={onEngrave} className="flex flex-wrap items-center gap-2 px-1 py-1 sm:flex-nowrap">
          <label htmlFor="cfg-name" className="sr-only">Nombre para grabar en la virola</label>
          <input
            id="cfg-name"
            value={config.name}
            onChange={(e) => onName(e.target.value)}
            maxLength={NAME_MAX}
            placeholder="Tu nombre"
            autoComplete="off"
            className="h-12 min-w-0 flex-1 basis-full rounded-full border border-musgo/15 bg-white/70 px-5 text-base font-semibold outline-none placeholder:text-musgo/40 focus:border-musgo/40 focus-visible:ring-2 focus-visible:ring-cobre-2 sm:basis-auto"
          />
          <div role="radiogroup" aria-label="Letra del grabado" className="flex gap-1">
            {keys(FONTS).map((k: FontKey) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={config.font === k}
                aria-label={`Letra ${FONTS[k].label}`}
                onClick={() => setConfig({ font: k })}
                className="grid h-12 w-14 place-items-center rounded-2xl text-xl transition-colors duration-300 hover:bg-musgo/5 aria-checked:bg-musgo aria-checked:text-crema"
                style={{ fontFamily: FONTS[k].css, fontStyle: k === 'serif' ? 'italic' : undefined, fontWeight: k === 'serif' ? 700 : 400 }}
              >
                Aa
              </button>
            ))}
          </div>
          <button type="submit" data-tint className="btn roll-host h-12 shrink-0 rounded-full bg-musgo px-5 text-sm font-bold text-crema">
            <Roll>Grabar</Roll>
          </button>
        </form>
      )
  }
}

function waLink(c: Config, total: number) {
  const lines = [
    '¡Hola La Virola! Quiero este mate:',
    `• Forma: ${SHAPES[c.shape].label}`,
    `• Material: ${MATERIALS[c.material].label}`,
    `• Virola: ${METALS[c.metal].label}`,
    c.name.trim() ? `• Grabado: "${c.name.trim()}" en letra ${FONTS[c.font].label.toLowerCase()}` : '• Sin grabado',
    `• Bombilla: ${BOMBILLAS[c.bombilla].label}`,
    `Total: ${formatPrice(total)}`,
  ]
  // Cuando el taller tenga su número, va después de wa.me/ (ej. wa.me/549XXXXXXXXXX)
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 32 32" className="size-5 shrink-0" aria-hidden="true">
      <circle cx="16" cy="16" r="16" fill="#25D366" />
      <path fill="#fff" d="M23.3 8.7A10.2 10.2 0 0 0 7.2 21l-1.4 5.2 5.3-1.4a10.2 10.2 0 0 0 4.9 1.2 10.2 10.2 0 0 0 7.3-17.3zm-7.3 15.7a8.5 8.5 0 0 1-4.3-1.2l-.3-.2-3.2.8.9-3.1-.2-.3a8.5 8.5 0 1 1 7.1 4zm4.7-6.3c-.3-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a7 7 0 0 1-3.5-3c-.3-.5.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 4.9 4.9 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3z" />
    </svg>
  )
}

function Summary({ config }: { config: Config }) {
  const total = totalPrice(config)
  const priceEl = useRef<HTMLSpanElement>(null)
  const shown = useRef({ v: total })

  // El total cuenta hasta el nuevo valor
  useEffect(() => {
    const el = priceEl.current
    if (!el) return
    const tw = gsap.to(shown.current, {
      v: total, duration: 0.8, ease: 'expo.out',
      onUpdate: () => { el.textContent = formatPrice(Math.round(shown.current.v / 100) * 100) },
    })
    return () => { tw.kill() }
  }, [total])

  const rows: [string, string, number][] = [
    ['Forma', SHAPES[config.shape].label, SHAPES[config.shape].price],
    ['Material', MATERIALS[config.material].label, MATERIALS[config.material].price],
    ['Virola', METALS[config.metal].label, METALS[config.metal].price],
    ['Grabado', config.name.trim() ? `“${config.name.trim()}”` : 'Sin grabado', config.name.trim() ? ENGRAVE_PRICE : 0],
    ['Bombilla', BOMBILLAS[config.bombilla].label, BOMBILLAS[config.bombilla].price],
  ]

  return (
    <aside aria-label="Resumen de tu mate" className="flex flex-col rounded-[32px] bg-musgo p-7 text-crema">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-yerba-2">Tu mate</p>
      <dl className="mt-5 divide-y divide-crema/10 border-y border-crema/10 text-[15px]">
        {rows.map(([k, v, p]) => (
          <div key={k} className="flex items-baseline gap-3 py-3">
            <dt className="w-20 shrink-0 text-crema/60">{k}</dt>
            <dd className="min-w-0 flex-1 truncate font-semibold">{v}</dd>
            <dd className="shrink-0 tabular-nums text-crema/60">{k === 'Forma' ? formatPrice(p) : p ? `+${formatPrice(p)}` : '—'}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto pt-7">
        <p className="text-sm text-crema/60">Total</p>
        <p className="font-display text-[clamp(2.6rem,4vw,3.6rem)] font-medium leading-none tracking-[-0.02em] tabular-nums">
          <span ref={priceEl}>{formatPrice(total)}</span>
        </p>
        <a
          href={waLink(config, total)}
          target="_blank"
          rel="noreferrer"
          data-tint
          className="btn roll-host mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-crema px-6 py-4 text-[15px] font-bold text-musgo"
        >
          <WhatsAppIcon />
          <Roll>Pedir por WhatsApp</Roll>
        </a>
        <p className="mt-4 text-center text-[13px] leading-snug text-crema/60">Lo grabamos en 1 día y llega en 3 a 5 días.</p>
      </div>
    </aside>
  )
}

export function Configurator() {
  const { config, setConfig, engrave } = useStore()
  const [tab, setTab] = useState<TabId>('forma')
  const panel = useRef<HTMLDivElement>(null)
  const typing = useRef<number | undefined>(undefined)
  const root = useRef<HTMLElement>(null)
  const pin = useRef<HTMLDivElement>(null)
  const desktop = useIsDesktop()

  useEffect(() => () => window.clearTimeout(typing.current), [])

  // Escritorio: al llegar, el diseñador queda fijo un rato antes de seguir bajando
  useGSAP(() => {
    if (!desktop) return
    ScrollTrigger.create({ trigger: root.current, start: 'top top', end: '+=70%', pin: pin.current, anticipatePin: 1 })
  }, { dependencies: [desktop], scope: root, revertOnUpdate: true })

  // El contenido del dock entra suave al cambiar de pestaña
  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from(panel.current!.children, { y: 10, opacity: 0, duration: 0.5, ease: 'expo.out' })
  }, { dependencies: [tab], scope: panel })

  const onName = (value: string) => {
    setConfig({ name: value.slice(0, NAME_MAX) })
    window.clearTimeout(typing.current)
    typing.current = window.setTimeout(() => engrave(), 700)
  }
  const onEngrave = (e: FormEvent) => {
    e.preventDefault()
    window.clearTimeout(typing.current)
    engrave()
  }

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    const next = TABS[(i + d + TABS.length) % TABS.length].id
    setTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }

  return (
    <section id="configurador" ref={root} className="bg-crema">
      <div ref={pin} className="px-6 py-20 md:h-svh md:min-h-[760px] md:px-10 md:py-8">
      <div className="mx-auto flex h-full max-w-[1440px] flex-col gap-6">
        <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          <div>
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-cobre-2">Diseñador</p>
            <RevealWords as="h2" text="Armalo a tu gusto." className="block font-display text-[clamp(2.8rem,5vw,4.8rem)] font-medium leading-[0.92] tracking-[-0.025em]" />
          </div>
          <p className="max-w-[340px] text-[15px] leading-relaxed text-musgo-soft">
            Elegí forma, material, virola y bombilla. Escribí el nombre y miralo grabarse. Arrastrá el mate para girarlo.
          </p>
        </header>

        <div className="grid min-h-0 flex-1 gap-6 md:grid-cols-[1fr_340px]">
          {/* Escenario con el mate y el dock */}
          <div className="relative h-[64svh] min-h-[480px] overflow-hidden rounded-[32px] bg-[radial-gradient(ellipse_at_50%_38%,var(--color-salvia)_0%,var(--color-salvia-2)_70%)] md:h-auto md:min-h-0">
            <div className="absolute inset-x-0 top-0 bottom-[188px]">
              <ConfigScene />
            </div>

            <div className="absolute inset-x-3 bottom-3 rounded-[26px] border border-white/60 bg-crema/75 p-2 shadow-[0_20px_50px_-20px_rgba(30,42,31,0.35)] backdrop-blur-xl md:inset-x-auto md:left-1/2 md:w-[min(calc(100%-2.5rem),680px)] md:-translate-x-1/2 md:bottom-5">
              <div
                ref={panel}
                id={`panel-${tab}`}
                role="tabpanel"
                aria-labelledby={`tab-${tab}`}
                className="flex min-h-[92px] items-center justify-center"
              >
                <Panel tab={tab} config={config} setConfig={setConfig} onName={onName} onEngrave={onEngrave} />
              </div>
              <div role="tablist" aria-label="Partes del mate" className="mt-1 flex gap-1 overflow-x-auto rounded-full bg-musgo/5 p-1 [scrollbar-width:none]">
                {TABS.map((t, i) => (
                  <button
                    key={t.id}
                    id={`tab-${t.id}`}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    aria-controls={`panel-${t.id}`}
                    tabIndex={tab === t.id ? 0 : -1}
                    onClick={(e) => {
                      setTab(t.id)
                      // Solo desplaza la barra de pestañas de costado, nunca la página
                      const b = e.currentTarget, list = b.parentElement!
                      list.scrollTo({ left: b.offsetLeft - (list.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' })
                    }}
                    onKeyDown={(e) => onTabKey(e, i)}
                    className="flex-1 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold text-musgo-soft transition-colors duration-300 hover:text-musgo aria-selected:bg-musgo aria-selected:text-crema"
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Summary config={config} />
        </div>
      </div>
      </div>
    </section>
  )
}
