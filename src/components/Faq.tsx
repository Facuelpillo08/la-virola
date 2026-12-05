import { memo, useId, useState } from 'react'
import { NAME_MAX } from '../catalog'
import { RevealWords } from './RevealWords'

const QA: { q: string; a: string; assumed?: boolean }[] = [
  { q: '¿Cuánto tarda en llegar?', a: 'Lo grabamos el mismo día que entra el pedido y el correo tarda de 3 a 5 días hábiles, según tu zona.' },
  { q: '¿Hacen envíos a todo el país?', a: 'Sí, por correo a domicilio o a sucursal. Si estás en La Plata o Berisso, también podés retirarlo en el taller.' },
  { q: '¿Cuántas letras entran en el grabado?', a: `Hasta ${NAME_MAX}, contando los espacios. En letra cursiva lucen mejor los nombres cortos o los apodos.` },
  { q: '¿El mate viene curado?', a: 'Sí. Lo curamos 48 horas en el taller, así que te llega listo para cebar el primero.' },
  { q: '¿Cómo lo cuido?', a: 'Vacialo después de cada uso y dejalo secar al aire, lejos del sol directo. El cuero se limpia con un trapo apenas húmedo.' },
  { q: '¿Cómo pago?', a: 'Por transferencia o Mercado Pago. Cuando nos mandás el pedido por WhatsApp, te pasamos los datos y coordinamos el envío.', assumed: true },
]

function Item({ q, a, open, onToggle, assumed }: { q: string; a: string; open: boolean; onToggle: () => void; assumed?: boolean }) {
  const id = useId()
  return (
    <li className="border-b border-musgo/15">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          className="group flex w-full items-center justify-between gap-6 py-6 text-left"
        >
          <span className="font-display text-[clamp(1.35rem,2vw,1.75rem)] font-medium leading-tight tracking-[-0.01em] transition-colors duration-300 group-hover:text-cobre">{q}</span>
          <span
            aria-hidden="true"
            className={`relative grid size-10 shrink-0 place-items-center rounded-full border border-musgo/20 transition-[background-color,border-color,transform] duration-500 ease-[var(--ease-out-expo)] group-hover:border-musgo ${open ? 'rotate-45 bg-musgo text-crema' : ''}`}
          >
            <span className="absolute h-[1.5px] w-3.5 bg-current" />
            <span className="absolute h-3.5 w-[1.5px] bg-current" />
          </span>
        </button>
      </h3>
      <div id={id} className={`grid transition-[grid-template-rows,opacity] duration-600 ease-[var(--ease-out-expo)] ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <p className="max-w-[600px] pb-7 text-[17px] leading-relaxed text-musgo-soft" data-assumed={assumed || undefined}>{a}</p>
        </div>
      </div>
    </li>
  )
}

export const Faq = memo(function Faq() {
  const [open, setOpen] = useState(0)
  return (
    <section id="preguntas" className="bg-salvia px-6 py-20 md:px-10 md:py-28">
      <div className="mx-auto grid max-w-[1440px] gap-12 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-4">
          <div className="md:sticky md:top-28">
            <p className="mb-5 text-sm font-bold uppercase tracking-[0.16em] text-cobre-2">Preguntas</p>
            <RevealWords as="h2" text="Lo que más nos preguntan." className="block font-display text-[clamp(2.8rem,4.6vw,4.4rem)] font-medium leading-[0.92] tracking-[-0.025em]" />
            <p className="mt-6 max-w-[320px] text-[15px] leading-relaxed text-musgo-soft">
              ¿Otra duda? Escribinos por WhatsApp cuando armes tu mate y te respondemos en el día.
            </p>
          </div>
        </div>
        <ul className="border-t border-musgo/15 md:col-span-7 md:col-start-6">
          {QA.map((x, i) => (
            <Item key={x.q} q={x.q} a={x.a} assumed={x.assumed} open={open === i} onToggle={() => setOpen(open === i ? -1 : i)} />
          ))}
        </ul>
      </div>
    </section>
  )
})
