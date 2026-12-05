import * as THREE from 'three'

// Generador pseudoaleatorio estable (misma textura en cada carga)
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

/** Dibuja algo y lo repite a los costados para que la costura vertical de la UV no se note */
const wrapX = (W: number, x: number, rad: number, draw: (ox: number) => void) => {
  draw(0)
  if (x - rad < 0) draw(W)
  if (x + rad > W) draw(-W)
}

// Una sola textura de cada una para todas las escenas: el mismo THREE.Texture sirve en varios
// WebGLRenderer (cada uno guarda su copia en la GPU), así el lienzo se dibuja una vez. No se liberan.
let calabazaTex: THREE.CanvasTexture | null = null
let calabazaDetailTex: THREE.CanvasTexture | null = null
let yerbaTex: THREE.CanvasTexture | null = null
let sparkTex: THREE.CanvasTexture | null = null

/**
 * Color de la calabaza curada: una vuelta completa del mate (2:1, para que no se estire).
 * Capas: tono miel, manchas del curado, vetas a lo largo, punteado y rayones claros.
 */
function drawCalabaza() {
  const W = 2048, H = 1024
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!; const r = rng(7)

  g.fillStyle = '#bf8a4f'; g.fillRect(0, 0, W, H)

  // Moteado grande: zonas más doradas y más tostadas
  for (let i = 0; i < 340; i++) {
    const x = r() * W, y = r() * H, rad = 60 + r() * 260
    const tone = r()
    const col = tone < 0.45 ? `rgba(112,62,24,${0.1 + r() * 0.14})` : tone < 0.8 ? `rgba(226,170,96,${0.1 + r() * 0.12})` : `rgba(160,104,44,${0.12 + r() * 0.1})`
    wrapX(W, x, rad, (ox) => {
      const grd = g.createRadialGradient(x + ox, y, 0, x + ox, y, rad)
      grd.addColorStop(0, col); grd.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grd; g.fillRect(x + ox - rad, y - rad, rad * 2, rad * 2)
    })
  }

  // Manchas del curado: grupos irregulares, oscuros, con el borde un poco más marcado
  for (let i = 0; i < 26; i++) {
    const cx = r() * W, cy = H * (0.15 + r() * 0.7)
    const n = 6 + ((r() * 10) | 0)
    for (let j = 0; j < n; j++) {
      const x = cx + (r() - 0.5) * 160, y = cy + (r() - 0.5) * 90, rad = 18 + r() * 60
      wrapX(W, x, rad, (ox) => {
        const grd = g.createRadialGradient(x + ox, y, rad * 0.2, x + ox, y, rad)
        grd.addColorStop(0, 'rgba(92,48,16,.1)')
        grd.addColorStop(0.75, 'rgba(78,38,12,.15)')
        grd.addColorStop(1, 'rgba(78,38,12,0)')
        g.fillStyle = grd; g.fillRect(x + ox - rad, y - rad, rad * 2, rad * 2)
      })
    }
  }

  // Vetas a lo largo (la calabaza crece en esa dirección), apenas onduladas
  for (let i = 0; i < 420; i++) {
    const x = r() * W, y = r() * H, len = 40 + r() * 200, amp = 3 + r() * 8
    g.strokeStyle = r() > 0.45 ? `rgba(96,52,18,${0.03 + r() * 0.045})` : `rgba(238,196,132,${0.03 + r() * 0.04})`
    g.lineWidth = 0.6 + r() * 2.2
    wrapX(W, x, amp + 4, (ox) => {
      g.beginPath(); g.moveTo(x + ox, y)
      g.bezierCurveTo(x + ox + amp, y + len * 0.33, x + ox - amp, y + len * 0.66, x + ox + (r() - 0.5) * amp, y + len)
      g.stroke()
    })
  }

  // Punteado (lenticelas): puntitos oscuros, más densos en algunas zonas
  for (let i = 0; i < 70; i++) {
    const cx = r() * W, cy = r() * H, spread = 40 + r() * 140, n = 40 + ((r() * 120) | 0)
    for (let j = 0; j < n; j++) {
      const x = (cx + (r() - 0.5) * spread * 2 + W) % W, y = cy + (r() - 0.5) * spread
      const rad = 0.35 + r() * r() * 1.1
      g.fillStyle = `rgba(66,34,12,${0.3 + r() * 0.35})`
      g.beginPath(); g.ellipse(x, y, rad, rad * (0.7 + r() * 0.5), r() * 3, 0, 7); g.fill()
    }
  }
  for (let i = 0; i < 5000; i++) {
    const rad = 0.3 + r() * 0.6
    g.fillStyle = `rgba(74,40,14,${0.15 + r() * 0.25})`
    g.beginPath(); g.arc(r() * W, r() * H, rad, 0, 7); g.fill()
  }

  // Rayones y marcas claras del raspado
  g.lineCap = 'round'
  for (let i = 0; i < 24; i++) {
    const x = r() * W, y = r() * H, a = -0.6 + r() * 1.2, len = 6 + r() * 28
    g.strokeStyle = `rgba(236,200,146,${0.08 + r() * 0.1})`
    g.lineWidth = 0.5 + r() * 0.8
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * len, y + Math.cos(a) * len); g.stroke()
  }

  // Tono del curado: más oscuro en la base (abajo del lienzo) y cerca de la boca (arriba)
  const v = g.createLinearGradient(0, 0, 0, H)
  v.addColorStop(0, 'rgba(84,46,18,.34)')
  v.addColorStop(0.22, 'rgba(84,46,18,0)')
  v.addColorStop(0.6, 'rgba(84,46,18,0)')
  v.addColorStop(1, 'rgba(70,36,12,.45)')
  g.fillStyle = v; g.fillRect(0, 0, W, H)
  return c
}

/**
 * Detalle fino que se repite: el poro de la cáscara. Se usa como relieve y como oclusión
 * (oscurece los poros con la luz del entorno), así de cerca se ve nítido aunque el color sea más grueso.
 */
function drawCalabazaDetail() {
  const S = 512
  const c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!; const r = rng(99)
  g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, S, S)
  // ondulación suave
  for (let i = 0; i < 160; i++) {
    const x = r() * S, y = r() * S, rad = 20 + r() * 70
    const light = r() > 0.5
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const grd = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
      grd.addColorStop(0, light ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'); grd.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = grd; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
    }
  }
  // poros hundidos, con algunos más grandes y agrupados
  for (let i = 0; i < 3400; i++) {
    const x = r() * S, y = r() * S, rad = 0.45 + r() * r() * 1.6
    g.fillStyle = `rgba(20,10,0,${0.3 + r() * 0.4})`
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      if (Math.abs(x + ox - S / 2) > S / 2 + 4 || Math.abs(y + oy - S / 2) > S / 2 + 4) continue
      g.beginPath(); g.arc(x + ox, y + oy, rad, 0, 7); g.fill()
    }
  }
  return c
}

export function calabazaTexture() {
  if (calabazaTex) return calabazaTex
  const t = (calabazaTex = new THREE.CanvasTexture(drawCalabaza()))
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** Se repite ~cada media unidad, en las dos direcciones (la vuelta del mate mide ~7) */
export function calabazaDetailTexture() {
  if (calabazaDetailTex) return calabazaDetailTex
  const t = (calabazaDetailTex = new THREE.CanvasTexture(drawCalabazaDetail()))
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(14, 5)
  t.anisotropy = 8
  return t
}

export function yerbaTexture() {
  if (yerbaTex) return yerbaTex
  const S = 512
  const c = document.createElement('canvas'); c.width = c.height = S
  const g = c.getContext('2d')!; const r = rng(42)
  g.fillStyle = '#6a7a33'; g.fillRect(0, 0, S, S)
  const cols = ['#4f5f22', '#7f9140', '#8fa24c', '#5d6c28', '#a6a56a']
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = cols[(r() * cols.length) | 0]
    const s = 0.8 + r() * 2.6
    g.fillRect(r() * S, r() * S, s, s * (0.6 + r()))
  }
  g.strokeStyle = '#c9c08a'; g.lineWidth = 1.6
  for (let i = 0; i < 90; i++) { // palitos
    const x = r() * S, y = r() * S, a = r() * 6.3, l = 5 + r() * 12
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
  }
  const t = (yerbaTex = new THREE.CanvasTexture(c))
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 2)
  return t
}

/** Brillo del láser */
export function sparkTexture() {
  if (sparkTex) return sparkTex
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, 'rgba(255,200,140,1)')
  grd.addColorStop(0.45, 'rgba(201,115,63,.6)'); grd.addColorStop(1, 'rgba(201,115,63,0)')
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128)
  return (sparkTex = new THREE.CanvasTexture(c))
}
