// A floating heart in every garden and windmill field. Tap one to read a reason.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { REASON_PLACES } from './places'
import { live, useGarden } from '../store'
import { tod } from '../night/tod'
import { chime } from '../audio/ambience'

function heartTexture(fill, glow) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  g.translate(64, 62)
  g.beginPath()
  for (let i = 0; i <= 80; i++) {
    const t = (i / 80) * Math.PI * 2
    g.lineTo(2.5 * 16 * Math.sin(t) ** 3, -2.5 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)))
  }
  g.closePath()
  g.shadowColor = glow; g.shadowBlur = 20
  g.fillStyle = fill; g.fill(); g.fill()
  g.shadowBlur = 0; g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export default function Hearts() {
  const group = useRef(), items = useRef([])
  const found = useGarden((s) => s.found)
  const tex = useMemo(() => ({ fresh: heartTexture('#ff3d74', '#ff7aa2'), read: heartTexture('#e7b64c', '#ffe08a') }), [])
  const hidden = useMemo(() => new THREE.MeshBasicMaterial({ visible: false }), [])
  useEffect(() => {
    const targets = REASON_PLACES.map((_, i) => ({ object: items.current[i], reach: 25, onPick: () => { chime('flower'); useGarden.getState().openNote(i) } }))
    targets.forEach((t) => live.targets.add(t))
    return () => targets.forEach((t) => live.targets.delete(t))
  }, [])
  useFrame(({ clock }) => {
    group.current.visible = useGarden.getState().mode !== 'aerial'
    const t = clock.elapsedTime
    items.current.forEach((m, i) => {
      m.position.y = 1.25 + Math.sin(t * 2 + i) * 0.08
      const sprite = m.children[0], read = useGarden.getState().found.includes(i)
      sprite.scale.setScalar(read ? 0.42 : 0.62 * (1 + 0.07 * Math.sin(t * 4 + i)))
      sprite.material.color.setScalar(1 + tod.uNight.value * 1.6)
    })
  })
  return (
    <group ref={group}>
      {REASON_PLACES.map((p, i) => (
        <group key={p.id} ref={(r) => (items.current[i] = r)} position={[p.x, 1.25, p.z]}>
          <sprite><spriteMaterial map={found.includes(i) ? tex.read : tex.fresh} transparent depthWrite={false} fog={false} /></sprite>
          <mesh material={hidden}><sphereGeometry args={[0.5, 8, 6]} /></mesh>
        </group>
      ))}
    </group>
  )
}
