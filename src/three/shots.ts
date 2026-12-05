import { useEffect, useSyncExternalStore } from 'react'
import type { Config } from '../catalog'

/**
 * Imágenes de mates generadas con el mismo modelo 3D (una sola escena oculta para toda la página).
 * Los componentes piden una imagen con useMateShot y la reciben cuando está lista.
 * En producción quedan guardadas en Cache Storage: en la próxima visita no se genera nada.
 */
/** full: el mate entero · close: la virola · macro: la textura del material, debajo de la virola */
export type ShotView = 'full' | 'close' | 'macro'
export type ShotRequest = { key: string; config: Config; view: ShotView }

// Huella del modelo, texturas, fuentes y código 3D (la calcula vite.config.ts): si algo cambia, se regeneran
declare const __SHOT_HASH__: string
const CACHE_NAME = `lv-shots-${typeof __SHOT_HASH__ === 'string' ? __SHOT_HASH__ : 'dev'}`
// En desarrollo no se guardan: el modelo cambia seguido y verías fotos viejas
const PERSIST = import.meta.env.PROD && typeof caches !== 'undefined' && window.isSecureContext

const cache = new Map<string, string>()
const queue: ShotRequest[] = []
/** Pedidos que se están buscando en Cache Storage o esperan en la cola */
const pending = new Set<string>()
const listeners = new Set<() => void>()
let version = 0

const emit = () => { version++; listeners.forEach((l) => l()) }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

export const shotKey = (c: Config, view: ShotView) =>
  [view, c.shape, c.material, c.metal, c.font, c.bombilla, c.name].join('|')

const shotUrl = (key: string) => `${location.origin}/__lv-shot/${encodeURIComponent(key)}`

let store: Promise<Cache | null> | null = null
function openStore() {
  store ??= caches.open(CACHE_NAME)
    .then((c) => {
      // Borra las fotos de versiones anteriores
      caches.keys()
        .then((names) => names.forEach((n) => { if (n.startsWith('lv-shots-') && n !== CACHE_NAME) caches.delete(n) }))
        .catch(() => {})
      return c
    })
    .catch(() => null)
  return store
}

async function readPersisted(key: string) {
  if (!PERSIST) return null
  try {
    const c = await openStore()
    const res = await c?.match(shotUrl(key))
    if (!res) return null
    const blob = await res.blob()
    return blob.size ? URL.createObjectURL(blob) : null
  } catch { return null }
}

function persist(key: string, blob: Blob) {
  if (!PERSIST) return
  openStore()
    .then((c) => c?.put(shotUrl(key), new Response(blob, { headers: { 'Content-Type': blob.type || 'image/webp' } })))
    .catch(() => {})
}

export function requestShot(config: Config, view: ShotView) {
  const key = shotKey(config, view)
  if (cache.has(key) || pending.has(key)) return
  pending.add(key)
  if (!PERSIST) { queue.push({ key, config, view }); emit(); return }
  readPersisted(key).then((url) => {
    if (url) { cache.set(key, url); pending.delete(key) }
    else queue.push({ key, config, view })
    emit()
  })
}

/** Para el estudio: la próxima imagen pendiente */
export const nextShot = () => queue[0]
/** La foto ya se sacó (falta comprimirla): sale de la cola para que el estudio pase a la siguiente */
export function takeShot(key: string) {
  const i = queue.findIndex((q) => q.key === key)
  if (i >= 0) { queue.splice(i, 1); emit() }
}
export function completeShot(key: string, blob: Blob | null) {
  cache.set(key, blob ? URL.createObjectURL(blob) : '')
  pending.delete(key)
  const i = queue.findIndex((q) => q.key === key)
  if (i >= 0) queue.splice(i, 1)
  if (blob) persist(key, blob)
  emit()
}
export const useShotQueue = () => useSyncExternalStore(subscribe, () => version)

/** Cuántas fotos faltan (las pedidas que todavía no llegaron), para que el cargador las espere */
export const useShotsLeft = () => useSyncExternalStore(subscribe, () => pending.size)
/** Cuántas se pidieron en total (para la barra del cargador) */
export const shotsRequested = () => cache.size + pending.size

/** Devuelve la imagen del mate (o undefined mientras se genera) */
export function useMateShot(config: Config, view: ShotView = 'full') {
  const key = shotKey(config, view)
  useEffect(() => { requestShot(config, view) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  // Solo cambia cuando llega su propia imagen: las demás fotos que terminan no lo re-renderizan
  return useSyncExternalStore(subscribe, () => cache.get(key))
}
