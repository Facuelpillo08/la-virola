import { startArt, type ArtEvent, type ArtInit, type ArtState } from './loaderArt'

let art: ReturnType<typeof startArt> | null = null
const post = (e: ArtEvent) => (self as unknown as Worker).postMessage(e, e.type === 'done' && e.frame ? [e.frame] : [])

self.onmessage = (m: MessageEvent<{ init: ArtInit; canvas: OffscreenCanvas } | { state: ArtState } | { stop: true }>) => {
  const d = m.data
  if ('init' in d) art = startArt(d.canvas, d.init, post)
  else if ('state' in d) art?.set(d.state)
  else art?.stop()
}
