import { memo, useRef, type ElementType } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

gsap.registerPlugin(ScrollTrigger, useGSAP)

/**
 * Texto que entra palabra por palabra desde una máscara cuando llega a la pantalla (una sola vez).
 */
export const RevealWords = memo(function RevealWords({ text, as: Tag = 'span', className = '' }: { text: string; as?: ElementType; className?: string }) {
  const ref = useRef<HTMLElement>(null)

  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from(ref.current!.querySelectorAll('[data-w] > span'), {
      yPercent: 110,
      duration: 1.1,
      ease: 'expo.out',
      stagger: 0.035,
      scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true },
    })
  }, { scope: ref })

  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} data-w aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] align-top">
          <span className="inline-block">{w}&nbsp;</span>
        </span>
      ))}
    </Tag>
  )
})
