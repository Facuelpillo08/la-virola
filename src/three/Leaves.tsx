import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const COLORS = ['#7A9A5A', '#A9C08C', '#5F7D45', '#8FAE6B', '#C2D4A8']

/** Hojitas de yerba flotando despacio alrededor del mate */
export function Leaves({ count = 90, intro }: { count?: number; intro: { current: number } }) {
  const ref = useRef<THREE.InstancedMesh>(null)

  const geometry = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, -0.05)
    s.quadraticCurveTo(0.035, 0, 0, 0.05)
    s.quadraticCurveTo(-0.035, 0, 0, -0.05)
    return new THREE.ShapeGeometry(s, 6)
  }, [])

  const seeds = useMemo(() => {
    const r = (a: number, b: number) => a + Math.random() * (b - a)
    return Array.from({ length: count }, () => ({
      x: r(-7.5, 7.5), y: r(-0.8, 4.6), z: r(-4, 2.5),
      s: r(0.6, 1.6), sp: r(0.08, 0.22), ph: r(0, Math.PI * 2),
      rx: r(0, 6), ry: r(0, 6), rs: r(0.2, 0.7),
    }))
  }, [count])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  const colored = useRef(false)

  useFrame(({ clock }) => {
    const m = ref.current
    if (!m) return
    if (!colored.current) {
      const c = new THREE.Color()
      seeds.forEach((_, i) => m.setColorAt(i, c.set(COLORS[i % COLORS.length])))
      if (m.instanceColor) m.instanceColor.needsUpdate = true
      colored.current = true
    }
    const t = clock.elapsedTime
    const k = intro.current
    seeds.forEach((p, i) => {
      const rise = ((p.y + t * p.sp + 0.8) % 5.4) - 0.8
      dummy.position.set(p.x + Math.sin(t * 0.3 + p.ph) * 0.25, rise, p.z + Math.cos(t * 0.25 + p.ph) * 0.2)
      dummy.rotation.set(p.rx + t * p.rs, p.ry + t * p.rs * 0.7, t * 0.2 + p.ph)
      dummy.scale.setScalar(p.s * k)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={ref} args={[geometry, undefined, count]} frustumCulled={false}>
      <meshStandardMaterial side={THREE.DoubleSide} roughness={0.8} />
    </instancedMesh>
  )
}
