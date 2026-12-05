import { METALS, type MaterialKey, type MetalKey } from './catalog'

const T = '/tex/'
const tinted = (rgba: string) => `linear-gradient(${rgba},${rgba}),url(${T}sw_cuero.webp)`

/** Fondo CSS de la muestra redonda de cada material (miniaturas de 192 px, no las texturas del 3D) */
export const MATERIAL_SWATCH: Record<MaterialKey, string> = {
  calabaza: 'radial-gradient(circle at 35% 30%,#d9a86c,#a8733d 55%,#7b4f25)',
  cueroMarron: `url(${T}sw_cuero_marron.webp)`,
  cueroNegro: tinted('rgba(30,30,30,.86)'),
  cueroVerde: tinted('rgba(70,98,52,.85)'),
  cueroCrudo: `url(${T}sw_cuero.webp)`,
  algarrobo: `url(${T}sw_algarrobo.webp)`,
  quebracho: `linear-gradient(rgba(110,45,20,.62),rgba(110,45,20,.62)),url(${T}sw_quebracho.webp)`,
}

/** Fondo CSS de la muestra de cada metal de la virola */
export const METAL_SWATCH = Object.fromEntries(
  Object.entries(METALS).map(([k, m]) => [k, `radial-gradient(circle at 34% 28%,#ffffff,${m.color} 42%,${m.ink} 120%)`]),
) as Record<MetalKey, string>
