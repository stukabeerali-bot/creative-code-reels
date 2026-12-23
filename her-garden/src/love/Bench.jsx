// A bench for two behind the signpost. Tap it after dark to sit and look up at the stars.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BENCH } from '../world/layout'
import { textPlane } from '../world/text'
import { live, useGarden } from '../store'
import { tod } from '../night/tod'
import { chime } from '../audio/ambience'

const wood = new THREE.MeshLambertMaterial({ color: '#9a6638' })
const iron = new THREE.MeshLambertMaterial({ color: '#232a26' })
const BOX = new THREE.BoxGeometry(1, 1, 1)
const Box = ({ m, p, s, r }) => <mesh geometry={BOX} material={m} position={p} scale={s} rotation={r} />

export default function Bench() {
  const group = useRef()
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffd98a' }), [])
  const unseen = useMemo(() => new THREE.MeshBasicMaterial({ visible: false }), [])
  const sign = useMemo(() => textPlane('You & me ♥', 1.0, 0.2), [])
  useEffect(() => {
    const target = {
      object: group.current, reach: 18,
      onPick: () => {
        const st = useGarden.getState()
        if (st.seated) return
        chime('flower')
        if (st.time === 'night') st.set({ seated: true, card: null, menu: false, soundPanel: false, reasons: false })
        else st.set({ card: { kind: 'bench' }, menu: false, soundPanel: false, reasons: false })
      },
    }
    live.targets.add(target)
    return () => live.targets.delete(target)
  }, [])
  useFrame(() => {
    // out of the way while somebody is sitting on it
    group.current.visible = !useGarden.getState().seated
    lamp.color.set('#ffd98a').multiplyScalar(0.8 + tod.uNight.value * 3.2)
  })
  // local +z points south, towards the signpost: that is the back of the bench
  return (
    <group position={[BENCH.x, 0, BENCH.z]}>
      <group ref={group}>
        {[-0.17, 0, 0.17].map((z) => <Box key={z} m={wood} p={[0, 0.46, z]} s={[1.5, 0.05, 0.14]} />)}
        {[0.66, 0.84].map((y) => <Box key={y} m={wood} p={[0, y, 0.29]} s={[1.5, 0.14, 0.05]} />)}
        {[-0.72, 0.72].map((x) => (
          <group key={x} position-x={x}>
            <Box m={iron} p={[0, 0.23, -0.22]} s={[0.07, 0.46, 0.07]} />
            <Box m={iron} p={[0, 0.48, 0.27]} s={[0.07, 0.96, 0.07]} />
            <Box m={iron} p={[0, 0.66, 0.02]} s={[0.07, 0.05, 0.55]} />
            <Box m={iron} p={[0, 0.56, -0.22]} s={[0.06, 0.2, 0.06]} />
          </group>
        ))}
        <mesh geometry={sign.geometry} material={sign.material} position={[0, 0.84, 0.32]} />
        <group position={[1.02, 0, 0.12]}>
          <Box m={iron} p={[0, 0.02, 0]} s={[0.24, 0.04, 0.24]} />
          <mesh material={lamp} position={[0, 0.17, 0]}><cylinderGeometry args={[0.08, 0.08, 0.22, 8]} /></mesh>
          <mesh material={iron} position={[0, 0.34, 0]}><coneGeometry args={[0.14, 0.11, 8]} /></mesh>
        </group>
        <mesh material={unseen} position={[0, 0.55, 0]}><boxGeometry args={[1.8, 1.1, 0.9]} /></mesh>
      </group>
    </group>
  )
}
