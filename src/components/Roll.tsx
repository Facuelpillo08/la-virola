import { memo, type CSSProperties } from 'react'

/**
 * Texto que gira al pasar el mouse: cada letra rueda como un tambor, una tras otra,
 * y aparece la misma letra en cobre (o en el color de --roll-color).
 * El elemento que lo contiene necesita la clase `roll-host`.
 */
export const Roll = memo(function Roll({ children }: { children: string }) {
  const chars = Array.from(children)
  return (
    <span className="roll">
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {chars.map((c, i) => {
          const ch = c === ' ' ? ' ' : c
          return (
            <span key={i} className="roll-ch" style={{ '--i': i } as CSSProperties}>
              <span className="roll-a">{ch}</span>
              <span className="roll-b">{ch}</span>
            </span>
          )
        })}
      </span>
    </span>
  )
})
