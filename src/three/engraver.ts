import * as THREE from 'three'
import { FONTS, METALS, type Config } from '../catalog'

// El lienzo cubre solo la mitad delantera de la virola (el nombre ocupa ~36% de la vuelta):
// la mitad de píxeles que pintar y subir a la GPU en cada cuadro del grabado.
const FULL = 3072
const W = FULL / 2

type Layer = 'color' | 'rough' | 'bump'
const mk = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h })
// Lienzos en el procesador (no en la placa de video): son chicos y se dibujan en milisegundos, y así el
// desenfoque y los degradés no compilan efectos en la GPU ni frenan el 3D (era un tirón de 150-250 ms por grabado)
const ctx = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!

/**
 * Dibuja el grabado de la virola en cuatro canvas (color, rugosidad+metalicidad, relieve y brillo
 * del láser) que el material del metal usa como texturas. El grabado terminado se arma una sola vez
 * por nombre/letra/metal; en cada cuadro del láser solo se copia la parte ya grabada.
 */
export class Engraver {
  H = 256
  progress = 0
  /** 0 → 1: calor que queda en lo recién grabado (se enfría después de que pasa el láser) */
  heat = 0
  /** Alto del punto del láser en el canvas (px), lo mueve el barrido */
  spotY = 128
  edgeU = 0.5
  textW = 0
  /** Alto de las letras en px del canvas, para que el barrido no se salga del nombre */
  textH = 0
  readonly canvases = { color: mk(W, 256), rough: mk(W, 256), bump: mk(W, 256), glow: mk(W, 256) }
  readonly textures: Record<keyof Engraver['canvases'], THREE.CanvasTexture>
  // Capas armadas: el metal sin grabar, el metal grabado entero y la silueta del nombre
  private base = { color: mk(W, 256), rough: mk(W, 256), bump: mk(W, 256) }
  private done = { color: mk(W, 256), rough: mk(W, 256), bump: mk(W, 256) }
  private mask = mk(W, 256)
  private key = ''
  private x0 = 0

  constructor() {
    const t = {} as Record<keyof Engraver['canvases'], THREE.CanvasTexture>
    for (const k of Object.keys(this.canvases) as (keyof Engraver['canvases'])[]) {
      t[k] = new THREE.CanvasTexture(this.canvases[k])
      t[k].anisotropy = 8
      t[k].wrapS = THREE.ClampToEdgeWrapping
      t[k].repeat.x = FULL / W
      t[k].offset.x = -(FULL / W - 1) / 2
    }
    t.color.colorSpace = THREE.SRGBColorSpace
    t.glow.colorSpace = THREE.SRGBColorSpace
    this.textures = t
  }

  /** Alto del canvas según la proporción real de la virola (circunferencia vs alto) */
  resize(vr: number, vh: number) {
    const H = Math.round((FULL * vh) / (Math.PI * 2 * vr))
    if (H === this.H) return
    this.H = H
    for (const c of [...Object.values(this.canvases), ...Object.values(this.base), ...Object.values(this.done), this.mask]) c.height = H
    for (const k of Object.keys(this.canvases) as (keyof Engraver['canvases'])[]) {
      this.textures[k].dispose()
      this.textures[k].image = this.canvases[k]
    }
    this.key = ''
  }

  /** Arma las capas fijas (solo cuando cambia algo que se ve) */
  private build(config: Config) {
    const { H } = this
    const f = FONTS[config.font]
    const metal = METALS[config.metal]
    const name = config.name.trim()
    const key = `${H}|${name}|${config.font}|${config.metal}|${document.fonts?.status}`
    if (key === this.key) return
    this.key = key
    // Rugosidad en el canal verde y metalicidad en el azul (three los lee así de la misma textura)
    const r = Math.round(metal.rough * 255)
    const cx = W / 2, cy = H / 2

    for (const k of ['color', 'rough', 'bump'] as Layer[]) {
      const g = ctx(this.base[k])
      g.globalAlpha = 1
      g.fillStyle = k === 'color' ? '#ffffff' : k === 'bump' ? '#ffffff' : `rgb(0,${r},255)`
      g.fillRect(0, 0, W, H)
      // Líneas finas de terminación arriba y abajo
      g.fillStyle = k === 'color' ? metal.ink : k === 'bump' ? '#000' : 'rgb(0,200,255)'
      g.globalAlpha = k === 'color' ? 0.55 : 1
      g.fillRect(0, H * 0.1, W, Math.max(2, H * 0.018))
      g.fillRect(0, H * 0.88, W, Math.max(2, H * 0.018))
      g.globalAlpha = 1
      const d = ctx(this.done[k])
      d.clearRect(0, 0, W, H)
      d.drawImage(this.base[k], 0, 0)
    }
    const m = ctx(this.mask)
    m.clearRect(0, 0, W, H)

    if (!name) { this.textW = 0; this.textH = 0; return }

    const font = (s: number) => `${f.weight} ${s}px ${f.css}`
    const setFont = (g: CanvasRenderingContext2D, s: number) => {
      g.font = font(s); g.letterSpacing = `${f.track * s}px`
      g.textAlign = 'center'; g.textBaseline = 'middle'
    }
    let size = H * f.scale
    setFont(m, size)
    let tw = m.measureText(name).width
    const maxW = FULL * 0.36 // que entre en la cara frontal
    if (tw > maxW) { size *= maxW / tw; setFont(m, size); tw = m.measureText(name).width }
    this.textW = tw
    this.textH = size * 0.62
    this.x0 = cx - tw / 2
    const ty = cy + size * 0.04

    // Silueta del nombre
    m.fillStyle = '#fff'
    m.fillText(name, cx, ty)

    // Color: halo apenas oxidado alrededor, letra oscura y las pasadas del láser marcadas
    {
      const g = ctx(this.done.color)
      setFont(g, size)
      g.save()
      g.shadowColor = metal.ink; g.shadowBlur = size * 0.09
      g.globalAlpha = 0.28
      g.fillStyle = metal.ink
      g.fillText(name, cx, ty)
      g.restore()
      const tmp = mk(W, H), t = ctx(tmp)
      t.drawImage(this.mask, 0, 0)
      t.globalCompositeOperation = 'source-in'
      t.fillStyle = metal.ink
      t.fillRect(0, 0, W, H)
      // Pasadas horizontales del láser (se ven de cerca, como en un grabado real)
      t.globalCompositeOperation = 'source-atop'
      const step = Math.max(3, Math.round(H / 110))
      for (let y = 0; y < H; y += step) {
        t.fillStyle = 'rgba(255,255,255,0.10)'; t.fillRect(0, y, W, 1)
        t.fillStyle = 'rgba(0,0,0,0.16)'; t.fillRect(0, y + 1, W, 1)
      }
      g.drawImage(tmp, 0, 0)
    }
    // Rugosidad/metalicidad: adentro de la letra es mate y casi sin brillo metálico (metal quemado)
    {
      const g = ctx(this.done.rough)
      setFont(g, size)
      g.fillStyle = 'rgb(0,228,70)'
      g.fillText(name, cx, ty)
    }
    // Relieve: borde suavizado = bisel, en vez de un escalón dentado
    {
      const g = ctx(this.done.bump)
      setFont(g, size)
      g.filter = `blur(${Math.max(1, size * 0.012)}px)`
      g.fillStyle = '#000'
      g.fillText(name, cx, ty)
      g.filter = 'none'
    }
  }

  draw(config: Config) {
    this.build(config)
    const { H } = this
    const tw = this.textW
    const clipX = tw ? this.x0 + tw * this.progress : 0
    if (tw) this.edgeU = 0.5 + (clipX / W - 0.5) * (W / FULL)

    for (const k of ['color', 'rough', 'bump'] as Layer[]) {
      const g = ctx(this.canvases[k])
      g.drawImage(this.base[k], 0, 0)
      if (clipX > 0) g.drawImage(this.done[k], 0, 0, clipX, H, 0, 0, clipX, H)
    }

    // Brillo: la estela incandescente que se enfría detrás del láser y el punto donde pega
    const g = ctx(this.canvases.glow)
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, W, H)
    if (tw && this.heat > 0) {
      const trail = tw * 0.32
      const from = Math.max(0, clipX - trail)
      g.drawImage(this.mask, from, 0, clipX - from, H, from, 0, clipX - from, H)
      g.globalCompositeOperation = 'source-in'
      const grd = g.createLinearGradient(clipX - trail, 0, clipX, 0)
      grd.addColorStop(0, 'rgba(120,20,0,0)')
      grd.addColorStop(0.45, 'rgba(200,60,10,0.55)')
      grd.addColorStop(0.85, 'rgba(255,140,50,0.95)')
      grd.addColorStop(1, 'rgba(255,235,200,1)')
      g.globalAlpha = this.heat
      g.fillStyle = grd
      g.fillRect(from, 0, clipX - from, H)
      g.globalAlpha = 1
      if (this.progress < 1) {
        g.globalCompositeOperation = 'lighter'
        const rr = H * 0.22
        const rg = g.createRadialGradient(clipX, this.spotY, 0, clipX, this.spotY, rr)
        rg.addColorStop(0, 'rgba(255,250,235,1)'); rg.addColorStop(0.2, 'rgba(255,170,90,0.85)'); rg.addColorStop(1, 'rgba(255,90,20,0)')
        g.fillStyle = rg; g.fillRect(clipX - rr, this.spotY - rr, rr * 2, rr * 2)
      }
    }
    g.globalCompositeOperation = 'destination-over'
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
    g.globalCompositeOperation = 'source-over'
    this.markDirty()
  }

  dispose() {
    for (const t of Object.values(this.textures)) t.dispose()
  }

  markDirty() {
    for (const t of Object.values(this.textures)) t.needsUpdate = true
  }
}
