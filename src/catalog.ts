// Catálogo de la matería (negocio ficticio, precios de ejemplo en pesos)

export const SHAPES = {
  imperial: {
    label: 'Imperial', sub: 'Clásico', price: 38000,
    pts: [[0, 0], [0.42, 0], [0.6, 0.06], [0.92, 0.34], [1.1, 0.78], [1.08, 1.22], [0.95, 1.56], [0.84, 1.8]],
    vr: 0.88, vh: 0.46,
  },
  camionero: {
    label: 'Camionero', sub: 'Boca ancha', price: 42000,
    pts: [[0, 0], [0.5, 0], [0.78, 0.08], [1.1, 0.42], [1.22, 0.86], [1.17, 1.24], [1.08, 1.48]],
    vr: 1.12, vh: 0.36,
  },
  torpedo: {
    label: 'Torpedo', sub: 'Alto y fino', price: 36000,
    pts: [[0, 0], [0.16, 0.02], [0.5, 0.32], [0.82, 0.84], [0.97, 1.36], [0.94, 1.82], [0.84, 2.1]],
    vr: 0.88, vh: 0.42,
  },
} as const

export const MATERIALS = {
  calabaza: { label: 'Calabaza', price: 0 },
  cueroMarron: { label: 'Cuero marrón', price: 6000 },
  cueroNegro: { label: 'Cuero negro', price: 6000 },
  cueroVerde: { label: 'Cuero verde', price: 6500 },
  cueroCrudo: { label: 'Cuero crudo', price: 6000 },
  algarrobo: { label: 'Algarrobo', price: 4000 },
  quebracho: { label: 'Quebracho', price: 5000 },
} as const

export const METALS = {
  acero: { label: 'Acero', price: 0, color: '#dfe1e5', rough: 0.2, ink: '#4a4c50' },
  alpaca: { label: 'Alpaca', price: 5000, color: '#e6dfd0', rough: 0.26, ink: '#4f4a40' },
  bronce: { label: 'Bronce', price: 7000, color: '#cf9a62', rough: 0.3, ink: '#4a2c14' },
} as const

export const FONTS = {
  script: { label: 'Cursiva', css: '"Great Vibes"', weight: '400', scale: 0.78, track: 0 },
  serif: { label: 'Clásica', css: '"Playfair Display"', weight: 'italic 700', scale: 0.56, track: 0 },
  block: { label: 'Imprenta', css: '"Bebas Neue"', weight: '400', scale: 0.66, track: 0.08 },
} as const

export const BOMBILLAS = {
  pico: { label: 'Pico de loro', sub: 'Curva, de alpaca', price: 3000 },
  recta: { label: 'Recta', sub: 'Clásica', price: 0 },
} as const

export const ENGRAVE_PRICE = 4500

export type ShapeKey = keyof typeof SHAPES
export type MaterialKey = keyof typeof MATERIALS
export type MetalKey = keyof typeof METALS
export type FontKey = keyof typeof FONTS
export type BombillaKey = keyof typeof BOMBILLAS

export type Config = {
  shape: ShapeKey
  material: MaterialKey
  metal: MetalKey
  font: FontKey
  bombilla: BombillaKey
  name: string
}

export const DEFAULT_CONFIG: Config = {
  shape: 'imperial',
  material: 'calabaza',
  metal: 'acero',
  font: 'script',
  bombilla: 'pico',
  name: 'Lucía',
}

export const NAME_MAX = 14

/** Precio más bajo con el nombre grabado (lo que la página promete) */
export const MIN_PRICE = Math.min(...Object.values(SHAPES).map((s) => s.price)) + ENGRAVE_PRICE

export const formatPrice = (n: number) => '$' + n.toLocaleString('es-AR')

export const totalPrice = (c: Config) =>
  SHAPES[c.shape].price + MATERIALS[c.material].price + METALS[c.metal].price +
  BOMBILLAS[c.bombilla].price + (c.name.trim() ? ENGRAVE_PRICE : 0)
