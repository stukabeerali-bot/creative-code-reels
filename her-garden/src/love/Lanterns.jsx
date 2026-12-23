// The secret ending: paper lanterns rise all around the signpost into the night.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { useGarden } from '../store'

const COUNT = 170

export default function Lanterns() {
  const mesh = useRef(), clock = useRef(0)
  const { geo, mat, items } = useMemo(() => {
    const R = rng(77)
    return {
      geo: new THREE.CylinderGeometry(0.24, 0.17, 0.44, 10),
      mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.02, 0.42), fog: false }),
      items: Array.from({ length: COUNT }, (_, i) => {
        const a = (R() - 0.5) * (i % 5 ? 2.6 : 6.28), r = 8 + Math.pow(R(), 0.8) * 42
        return { x: Math.sin(a) * r, z: -Math.cos(a) * r, delay: R() * 11, speed: 0.7 + R() * 0.8, sway: R() * 6.3, s: 0.8 + R() * 0.6, start: R() * 1.5 }
      }),
    }
  }, [])
  const o = useMemo(() => new THREE.Object3D(), [])
  const ending = useGarden((s) => s.ending), time = useGarden((s) => s.time)
  useEffect(() => { if (time !== 'night' && ending) useGarden.setState({ ending: false }) }, [time, ending])
  useFrame((_, dt) => {
    mesh.current.visible = ending && useGarden.getState().mode !== 'aerial'
    if (!ending) { clock.current = 0; return }
    clock.current += Math.min(dt, 0.1)
    items.forEach((it, i) => {
      const t = clock.current - it.delay
      const y = it.start + ((Math.max(0, t) * it.speed) % 30)
      o.position.set(it.x + Math.sin(clock.current * 0.5 + it.sway) * 0.4, y, it.z + Math.cos(clock.current * 0.4 + it.sway) * 0.3)
      o.scale.setScalar(t > 0 ? it.s * Math.min(1, t) : 0)
      o.updateMatrix()
      mesh.current.setMatrixAt(i, o.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[geo, mat, COUNT]} frustumCulled={false} visible={false} />
}
