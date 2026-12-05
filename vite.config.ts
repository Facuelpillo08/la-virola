import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'

/**
 * Huella de todo lo que cambia cómo se ven las fotos de mates (modelo, texturas, letras y código 3D).
 * Las fotos generadas se guardan en el navegador con esta versión: si algo cambia, se regeneran solas.
 */
function shotHash() {
  const h = createHash('sha1')
  const walk = (p: string) => {
    let st
    try { st = statSync(p) } catch { return }
    if (st.isDirectory()) { for (const f of readdirSync(p).sort()) walk(join(p, f)); return }
    h.update(p.split(sep).join('/'))
    h.update(readFileSync(p))
  }
  for (const p of ['src/three', 'src/catalog.ts', 'public/models', 'public/tex', 'public/fonts']) walk(p)
  return h.digest('hex').slice(0, 12)
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __SHOT_HASH__: JSON.stringify(shotHash()) },
  server: { port: 5190 },
  build: {
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        // three/R3F y la animación en archivos aparte: cambian poco y quedan en caché entre versiones
        advancedChunks: {
          groups: [
            { name: 'three', test: /node_modules[\/](three|three-stdlib|@react-three|maath|troika|camera-controls|@monogrid|meshline|stats)/ },
            { name: 'anim', test: /node_modules[\/](gsap|@gsap|lenis)/ },
            { name: 'react', test: /node_modules[\/](react|react-dom|scheduler)[\/]/ },
          ],
        },
      },
    },
  },
})
