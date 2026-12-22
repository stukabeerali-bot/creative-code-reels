// The central wooden signpost: six arrows, one towards each garden. Tap one to travel there.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GARDENS, SIGN_DISTANCE, dirOf } from './layout'
import { textPlane } from './text'
import { live, useGarden } from '../store'

const wood = new THREE.MeshLambertMaterial({ color: '#8b5a32' })
const dark = new THREE.MeshLambertMaterial({ color: '#4e301b' })

function arrowGeometry() {
  const s = new THREE.Shape()
  s.moveTo(0.12, -0.17); s.lineTo(1.95, -0.17); s.lineTo(2.25, 0); s.lineTo(1.95, 0.17); s.lineTo(0.12, 0.17); s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false })
  g.translate(0, 0, -0.035)
  return g
}
// opposite gardens share a height, so no two boards cross each other
const HEIGHT = { 'red-rose': 2.75, 'white-tulip': 2.33, 'pink-rose': 1.91, 'pink-tulip': 2.54, 'black-rose': 2.12, 'white-rose': 1.7 }

export default function Signpost() {
  const geo = useMemo(arrowGeometry, [])
  const refs = useRef([])
  const signs = useMemo(() => GARDENS.map((g) => {
    const [dx, dz] = dirOf(g.angle)
    return { g, yaw: Math.atan2(-dz, dx), label: textPlane(`${g.name.replace(' Garden', '')} · ${SIGN_DISTANCE} m`, 1.72, 0.27, '#fdf6e3', '700 %px Manrope, system-ui, sans-serif'), tip: new THREE.MeshLambertMaterial({ color: g.color }) }
  }), [])
  useEffect(() => {
    const targets = signs.map((s, i) => ({ object: refs.current[i], onPick: () => useGarden.getState().travel(s.g.id) }))
    targets.forEach((t) => live.targets.add(t))
    return () => targets.forEach((t) => live.targets.delete(t))
  }, [signs])
  return (
    <group>
      <mesh material={dark} position-y={1.5}><cylinderGeometry args={[0.11, 0.14, 3, 10]} /></mesh>
      <mesh material={wood} position-y={3.08}><coneGeometry args={[0.2, 0.22, 10]} /></mesh>
      <mesh material={dark} position-y={0.12}><cylinderGeometry args={[0.45, 0.55, 0.24, 16]} /></mesh>
      {signs.map(({ g, yaw, label, tip }, i) => (
        <group key={g.id} ref={(r) => (refs.current[i] = r)} position-y={HEIGHT[g.id]} rotation-y={yaw}>
          <mesh geometry={geo} material={wood} />
          <mesh material={tip} position={[0.2, 0, 0]}><boxGeometry args={[0.07, 0.35, 0.09]} /></mesh>
          {/* the arrow always points outwards; its lettering reads correctly from both sides */}
          <mesh geometry={label.geometry} material={label.material} position={[1.1, 0, 0.037]} />
          <mesh geometry={label.geometry} material={label.material} position={[1.1, 0, -0.037]} rotation-y={Math.PI} />
        </group>
      ))}
    </group>
  )
}
