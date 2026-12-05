import { memo } from 'react'
import type { Config } from '../catalog'
import { useMateShot, type ShotView } from '../three/shots'

/** Imagen de un mate generada con el modelo 3D; muestra un indicador mientras se genera */
export const MateImage = memo(function MateImage({ config, alt, view = 'full', className = '' }: { config: Config; alt: string; view?: ShotView; className?: string }) {
  const src = useMateShot(config, view)
  if (!src) {
    return (
      <span className="absolute inset-0 grid place-items-center" role="img" aria-label={alt}>
        <span className="size-10 animate-spin rounded-full border-2 border-musgo/15 border-t-musgo/60" />
      </span>
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      decoding="async"
      width={840}
      height={840}
      className={`size-full ${className || 'object-contain'} transition-transform duration-[1.2s] ease-[var(--ease-out-expo)] group-hover:scale-[1.03]`}
    />
  )
})
