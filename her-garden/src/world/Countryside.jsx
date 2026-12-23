// Windmills, farmhouses, barns, trees, hedges and garden gates.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from './terrain'
import { windUniforms } from '../shaders/wind'
import { tod } from '../night/tod'
import { GARDENS, FIELDS, FIELD_U0, MILL_U, HOUSES, DISTANT_FIELDS, fieldAt, nearCanal, U0, U1, halfWidth, toWorld, dirOf } from './layout'
import { textPlane } from './text'
import { inLoveBox } from '../love/places'
import { live, useGarden } from '../store'

const std = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra })
const M = {
  brick: std('#9c4a36'), white: std('#f2ede2'), green: std('#2f5b43'), thatch: std('#6b5236'), wood: std('#8a5a34'),
  darkWood: std('#54361f'), red: std('#b44a2c'), slate: std('#4a4f5a'), cream: std('#e9dcc0'), blue: std('#3f6b8c'), sail: std('#f4efe2', { side: THREE.DoubleSide }),
  glass: new THREE.MeshBasicMaterial({ color: '#34465a' }),
}
const BOX = new THREE.BoxGeometry(1, 1, 1)
const Box = ({ m, p, s, r }) => <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} />

function Windmill({ position, yaw, speed, body }) {
  const sails = useRef()
  useFrame(() => (sails.current.rotation.z = -windUniforms.uTime.value * speed))
  return (
    <group position={position} rotation-y={yaw}>
      <mesh material={body} position-y={5}><cylinderGeometry args={[2.1, 3.6, 10, 8]} /></mesh>
      <mesh material={M.white} position-y={3.4}><cylinderGeometry args={[4.1, 4.1, 0.25, 8]} /></mesh>
      <mesh material={M.thatch} position-y={11.2}><cylinderGeometry args={[1.2, 2.4, 2.4, 8]} /></mesh>
      <mesh material={M.thatch} position-y={12.7}><coneGeometry args={[1.25, 0.9, 8]} /></mesh>
      <Box m={M.green} p={[0, 1.2, 3.35]} s={[1.3, 2.4, 0.3]} />
      {[4.6, 7.4].map((y) => <Box key={y} m={M.glass} p={[0, y, 3.45 - y * 0.15]} s={[0.7, 0.9, 0.2]} />)}
      <Box m={M.darkWood} p={[0, 10.9, 2.3]} s={[0.5, 0.5, 1.6]} />
      <group ref={sails} position={[0, 10.9, 3.15]}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-z={(i * Math.PI) / 2}>
            <Box m={M.darkWood} p={[0, 4, 0]} s={[0.22, 8, 0.18]} />
            <Box m={M.sail} p={[0.75, 4.8, 0]} s={[1.3, 6, 0.04]} />
            {[2, 3.2, 4.4, 5.6, 6.8, 7.9].map((y) => <Box key={y} m={M.darkWood} p={[0.72, y, 0.05]} s={[1.45, 0.1, 0.08]} />)}
          </group>
        ))}
      </group>
    </group>
  )
}

function gableGeometry(w, h, d) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false })
  g.translate(0, 0, -d / 2)
  return g
}
function House({ position, yaw, wall, roof, size = 1, barn }) {
  const geo = useMemo(() => gableGeometry(6.6, 3, 8.4), [])
  return (
    <group position={position} rotation-y={yaw} scale={size}>
      <Box m={wall} p={[0, 1.6, 0]} s={[6, 3.2, 8]} />
      <mesh geometry={geo} material={roof} position-y={3.2} />
      <Box m={M.brick} p={[1.6, 5, -2]} s={[0.7, 2, 0.7]} />
      <Box m={barn ? M.darkWood : M.green} p={[0, barn ? 1.3 : 1.05, 4.03]} s={[barn ? 2.6 : 1.2, barn ? 2.6 : 2.1, 0.12]} />
      {!barn && [-1.9, 1.9].map((x) => (
        <group key={x} position={[x, 1.7, 4.04]}>
          <Box m={M.white} s={[1.35, 1.35, 0.08]} />
          <Box m={M.glass} p={[0, 0, 0.04]} s={[1.1, 1.1, 0.04]} />
          <Box m={M.white} p={[0, 0, 0.07]} s={[0.08, 1.1, 0.02]} />
        </group>
      ))}
      {[-1, 1].map((side) => [-2, 1.6].map((z) => <Box key={`${side}${z}`} m={M.glass} p={[side * 3.02, 1.7, z]} s={[0.08, 1.1, 1.1]} />))}
    </group>
  )
}

function Instances({ geometry, material, items }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    items.forEach((it, i) => {
      o.position.set(...it.p); o.scale.set(...it.s); o.rotation.set(0, it.r || 0, 0); o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      if (it.c) ref.current.setColorAt(i, c.set(it.c))
    })
    ref.current.instanceMatrix.needsUpdate = true
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} frustumCulled={false} />
}

function Trees() {
  const { trunks, crowns } = useMemo(() => {
    const R = rng(404), trunks = [], crowns = []
    const greens = ['#3f7a34', '#4f8c3a', '#6a9c3f', '#2f6834', '#7aa84a']
    for (let i = 0; i < 380; i++) {
      const a = R() * Math.PI * 2, r = 57 + Math.pow(R(), 1.4) * 150
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      // never in a flower field, a canal or a house
      if (inLoveBox(x, z, 4) || fieldAt(x, z) || fieldAt(x * 0.95, z * 0.95) || nearCanal(x, z, 3)) continue
      if (HOUSES.some((h) => Math.hypot(x - h.x, z - h.z) < 9)) continue
      if (DISTANT_FIELDS.some((d) => Math.max(Math.abs(x - d.x), Math.abs(z - d.z)) < d.size / 2 + 3)) continue
      const poplar = R() < 0.25, h = 2 + R() * 2.2, w = poplar ? 0.9 + R() * 0.3 : 1.6 + R() * 1.3
      trunks.push({ p: [x, h / 2, z], s: [0.28, h, 0.28] })
      const c = greens[Math.floor(R() * greens.length)]
      if (poplar) crowns.push({ p: [x, h + 2.4, z], s: [w, 3.6, w], c })
      else {
        crowns.push({ p: [x, h + w * 0.6, z], s: [w, w * 0.9, w], c, r: R() * 6 })
        crowns.push({ p: [x + w * 0.6, h + w * 0.2, z + w * 0.2], s: [w * 0.65, w * 0.6, w * 0.65], c, r: R() * 6 })
      }
    }
    return { trunks, crowns }
  }, [])
  const geo = useMemo(() => ({ trunk: new THREE.CylinderGeometry(0.6, 1, 1, 6), crown: new THREE.IcosahedronGeometry(1, 1) }), [])
  const mats = useMemo(() => ({ crown: new THREE.MeshLambertMaterial({ flatShading: true }) }), [])
  return (
    <>
      <Instances geometry={geo.trunk} material={M.darkWood} items={trunks} />
      <Instances geometry={geo.crown} material={mats.crown} items={crowns} />
    </>
  )
}

/** clipped hedges around each bed, open where the path enters */
function Hedges() {
  const items = useMemo(() => {
    const R = rng(12), out = []
    const add = (g, u, v) => {
      const [x, z] = toWorld(g, u, v)
      const s = 0.26 + R() * 0.05
      out.push({ p: [x, s * 0.7, z], s: [s, s * 0.9, s], c: R() < 0.5 ? '#2f5f28' : '#3a6e2e', r: R() * 6 })
    }
    for (const g of GARDENS) {
      for (let u = U0; u <= U1; u += 0.55) { add(g, u, halfWidth(u) + 0.3); add(g, u, -halfWidth(u) - 0.3) }
      for (let v = -halfWidth(U1); v <= halfWidth(U1); v += 0.55) add(g, U1 + 0.3, v)
      for (let v = 1.6; v <= halfWidth(U0); v += 0.5) { add(g, U0 - 0.25, v); add(g, U0 - 0.25, -v) }
    }
    return out
  }, [])
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 1), [])
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), [])
  return <Instances geometry={geo} material={mat} items={items} />
}

/** a wooden gate with the garden's name, and lanterns that glow at night */
function Gates({ onPick }) {
  const gates = useMemo(() => GARDENS.map((g) => {
    const [x, z] = toWorld(g, U0 - 0.25, 0), [dx, dz] = dirOf(g.angle)
    return { g, x, z, yaw: Math.atan2(-dx, -dz), sign: textPlane(g.name, 2.7, 0.46) }
  }), [])
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: '#fff0c0' }), [])
  useFrame(() => lamp.color.set('#fff0c0').multiplyScalar(0.75 + tod.uNight.value * 5))
  return gates.map(({ g, x, z, yaw, sign }) => (
    <group key={g.id} position={[x, 0, z]} rotation-y={yaw}>
      {[-1.55, 1.55].map((px) => (
        <group key={px} position-x={px}>
          <Box m={M.darkWood} p={[0, 1.25, 0]} s={[0.16, 2.5, 0.16]} />
          <mesh material={lamp} position={[0, 2.62, 0]}><sphereGeometry args={[0.11, 10, 8]} /></mesh>
        </group>
      ))}
      <Box m={M.wood} p={[0, 2.32, 0]} s={[3.3, 0.55, 0.1]} />
      <mesh geometry={sign.geometry} material={sign.material} position={[0, 2.32, 0.056]} />
      <mesh geometry={sign.geometry} material={sign.material} position={[0, 2.32, -0.056]} rotation-y={Math.PI} />
      <Box m={std(g.color)} p={[0, 2.66, 0]} s={[3.3, 0.07, 0.14]} />
    </group>
  ))
}

/** the six windmills you can visit: tap one from anywhere to travel to its flower fields */
function FieldWindmill({ field, body, speed }) {
  const group = useRef()
  const sign = useMemo(() => textPlane(field.name, 3.3, 0.44), [field])
  useEffect(() => {
    const target = { object: group.current, onPick: () => useGarden.getState().travel(field.id) }
    live.targets.add(target)
    return () => live.targets.delete(target)
  }, [field])
  return (
    <group rotation-y={(-field.angle * Math.PI) / 180}>
      <group ref={group}><Windmill position={[0, 0, -MILL_U]} yaw={0} speed={speed} body={body} /></group>
      <group position={[0, 0, -FIELD_U0]}>
        {[-1.85, 1.85].map((x) => <Box key={x} m={M.darkWood} p={[x, 1.6, 0]} s={[0.16, 3.2, 0.16]} />)}
        <Box m={M.wood} p={[0, 3.05, 0]} s={[3.86, 0.55, 0.1]} />
        <mesh geometry={sign.geometry} material={sign.material} position={[0, 3.05, 0.056]} />
      </group>
    </group>
  )
}

export default function Countryside() {
  // windows light up after dark
  useFrame(() => M.glass.color.set('#34465a').lerp(WARM, tod.uNight.value))
  const face = (x, z) => Math.atan2(-x, -z)
  // [wall, roof, size, barn] for each house position
  const styles = [[M.cream, M.red, 1], [M.brick, M.slate, 1], [M.white, M.red, 0.9], [M.brick, M.thatch, 1.2, true], [M.cream, M.slate, 1],
    [M.brick, M.red, 1.1], [M.white, M.thatch, 1], [M.red, M.slate, 1.2, true], [M.cream, M.red, 1], [M.blue, M.red, 0.9]]
  const bodies = [M.white, M.brick, M.green, M.white, M.brick, M.green]
  return (
    <group>
      {FIELDS.map((f, i) => <FieldWindmill key={f.id} field={f} body={bodies[i]} speed={0.45 + (i % 3) * 0.12} />)}
      {HOUSES.map(({ x, z }, i) => { const [wall, roof, size, barn] = styles[i]; return <House key={i} position={[x, 0, z]} yaw={face(x, z) + (i % 3 - 1) * 0.4} wall={wall} roof={roof} size={size} barn={barn} /> })}
      <Trees />
      <Hedges />
      <Gates />
    </group>
  )
}
const WARM = new THREE.Color('#ffcf7a').multiplyScalar(5)
