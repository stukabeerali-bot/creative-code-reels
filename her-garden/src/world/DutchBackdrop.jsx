import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, rng } from './terrain'

function Windmill({ x, z, scale = 1 }) {
  const rotor = useRef(null)
  const materials = useMemo(() => ({
    stone: new THREE.MeshStandardMaterial({ color: '#b9a18a', roughness: 1 }),
    roof: new THREE.MeshStandardMaterial({ color: '#4e3d36', roughness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ color: '#674733', roughness: 0.86 }),
    sail: new THREE.MeshStandardMaterial({ color: '#f3e7ce', roughness: 0.95 }),
    glass: new THREE.MeshStandardMaterial({ color: '#30434a', roughness: 0.26, metalness: 0.1 }),
  }), [])

  useFrame((_, dt) => {
    if (rotor.current) rotor.current.rotation.z += Math.min(dt, 0.05) * 0.12
  })

  return (
    <group position={[x, heightAt(x, z), z]} scale={scale}>
      <mesh position={[0, 3.5, 0]} material={materials.stone} castShadow>
        <cylinderGeometry args={[0.92, 1.55, 7, 18, 1]} />
      </mesh>
      <mesh position={[0, 7.05, 0]} material={materials.roof} castShadow>
        <cylinderGeometry args={[1.15, 1.3, 0.35, 18]} />
      </mesh>
      <mesh position={[0, 7.72, 0]} material={materials.roof} castShadow>
        <coneGeometry args={[1.3, 1.35, 18]} />
      </mesh>
      <mesh position={[0, 1.55, 0.93]} material={materials.wood}>
        <boxGeometry args={[0.85, 1.8, 0.12]} />
      </mesh>
      <mesh position={[-0.42, 4.65, 0.94]} material={materials.glass}>
        <boxGeometry args={[0.25, 0.62, 0.08]} />
      </mesh>
      <mesh position={[0.42, 4.65, 0.94]} material={materials.glass}>
        <boxGeometry args={[0.25, 0.62, 0.08]} />
      </mesh>
      <group ref={rotor} position={[0, 6.85, 1.18]}>
        <mesh material={materials.wood}>
          <cylinderGeometry args={[0.24, 0.24, 0.5, 16]} />
        </mesh>
        {Array.from({ length: 4 }, (_, index) => (
          <group key={index} rotation={[0, 0, index * Math.PI / 2]}>
            <mesh position={[0, 2.18, 0]} material={materials.wood} castShadow>
              <boxGeometry args={[0.16, 4.65, 0.1]} />
            </mesh>
            <mesh position={[-0.42, 2.22, 0.07]} material={materials.sail}>
              <boxGeometry args={[0.64, 2.95, 0.045]} />
            </mesh>
            <mesh position={[-0.42, 1.25, 0.1]} material={materials.wood}>
              <boxGeometry args={[0.72, 0.09, 0.06]} />
            </mesh>
            <mesh position={[-0.42, 3.15, 0.1]} material={materials.wood}>
              <boxGeometry args={[0.72, 0.09, 0.06]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function DutchHouse({ x, z, scale = 1, wall = '#ead9bf', roof = '#8d493b' }) {
  const materials = useMemo(() => ({
    wall: new THREE.MeshStandardMaterial({ color: wall, roughness: 0.92 }),
    roof: new THREE.MeshStandardMaterial({ color: roof, roughness: 0.95 }),
    trim: new THREE.MeshStandardMaterial({ color: '#493b32', roughness: 0.85 }),
    glass: new THREE.MeshStandardMaterial({ color: '#8ab0b8', roughness: 0.22, metalness: 0.08 }),
    door: new THREE.MeshStandardMaterial({ color: '#674a37', roughness: 0.9 }),
  }), [wall, roof])

  return (
    <group position={[x, heightAt(x, z), z]} scale={scale}>
      <mesh position={[0, 1.7, 0]} material={materials.wall} castShadow>
        <boxGeometry args={[7, 3.4, 5.7]} />
      </mesh>
      <mesh position={[-1.55, 3.88, 0]} rotation={[0, 0, -0.63]} material={materials.roof} castShadow>
        <boxGeometry args={[4.45, 0.28, 6.3]} />
      </mesh>
      <mesh position={[1.55, 3.88, 0]} rotation={[0, 0, 0.63]} material={materials.roof} castShadow>
        <boxGeometry args={[4.45, 0.28, 6.3]} />
      </mesh>
      <mesh position={[0, 1.1, 2.88]} material={materials.door}>
        <boxGeometry args={[1.05, 2.2, 0.12]} />
      </mesh>
      {[-2.05, 2.05].map((wx) => (
        <group key={wx} position={[wx, 2.15, 2.91]}>
          <mesh material={materials.trim}>
            <boxGeometry args={[1.12, 1.18, 0.11]} />
          </mesh>
          <mesh position={[0, 0, 0.07]} material={materials.glass}>
            <boxGeometry args={[0.86, 0.9, 0.05]} />
          </mesh>
          <mesh position={[0, 0, 0.11]} material={materials.trim}>
            <boxGeometry args={[0.055, 0.95, 0.04]} />
          </mesh>
        </group>
      ))}
      <mesh position={[2.25, 5.1, -1.55]} material={materials.trim}>
        <boxGeometry args={[0.58, 1.8, 0.58]} />
      </mesh>
      <mesh position={[0, 0.06, 0]}>
        <boxGeometry args={[8.2, 0.12, 6.8]} />
        <meshStandardMaterial color="#8c755c" roughness={1} />
      </mesh>
    </group>
  )
}

function DistantTreeLine() {
  const trees = useMemo(() => {
    const random = rng(402)
    return Array.from({ length: 42 }, (_, index) => ({
      x: -128 + index * 6.25 + (random() - 0.5) * 3,
      z: -172 + (random() - 0.5) * 11,
      height: 3.6 + random() * 3.8,
      width: 1.25 + random() * 1.25,
    }))
  }, [])
  const materials = useMemo(() => ({
    trunk: new THREE.MeshStandardMaterial({ color: '#654b37', roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#496b45', roughness: 1 }),
    leafLight: new THREE.MeshStandardMaterial({ color: '#64875a', roughness: 1 }),
  }), [])

  return (
    <group>
      {trees.map((tree, index) => {
        const ground = heightAt(tree.x, tree.z)
        return (
          <group key={index} position={[tree.x, ground, tree.z]}>
            <mesh position={[0, tree.height * 0.28, 0]} material={materials.trunk}>
              <cylinderGeometry args={[0.12, 0.2, tree.height * 0.58, 7]} />
            </mesh>
            <mesh position={[0, tree.height * 0.76, 0]} material={index % 3 ? materials.leaf : materials.leafLight}>
              <coneGeometry args={[tree.width, tree.height * 0.72, 8]} />
            </mesh>
            <mesh position={[0, tree.height * 0.96, 0]} material={materials.leaf}>
              <coneGeometry args={[tree.width * 0.72, tree.height * 0.54, 8]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function BackgroundCropFields() {
  const strips = [
    { x: -112, z: -142, w: 18, d: 48, color: '#6c8d51' },
    { x: -92, z: -147, w: 18, d: 55, color: '#a84152' },
    { x: -70, z: -145, w: 18, d: 50, color: '#d5a0b2' },
    { x: 94, z: -145, w: 20, d: 55, color: '#66834a' },
    { x: 116, z: -143, w: 18, d: 51, color: '#b64b5b' },
  ]
  return (
    <group>
      {strips.map((field) => (
        <group key={field.x} position={[field.x, heightAt(field.x, field.z) - 0.015, field.z]}>
          <mesh>
            <boxGeometry args={[field.w, 0.045, field.d]} />
            <meshStandardMaterial color={field.color} roughness={1} />
          </mesh>
          {Array.from({ length: 10 }, (_, row) => (
            <mesh key={row} position={[-field.w * 0.5 + (row + 0.5) * field.w / 10, 0.035, 0]}>
              <boxGeometry args={[0.12, 0.015, field.d - 1]} />
              <meshStandardMaterial color="#2e412d" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

export default function DutchBackdrop() {
  return (
    <group>
      <BackgroundCropFields />
      <DistantTreeLine />
      <Windmill x={-79} z={-142} scale={1.05} />
      <Windmill x={77} z={-154} scale={0.88} />
      <DutchHouse x={-12} z={-150} scale={0.9} wall="#e7d4b8" roof="#84443b" />
      <DutchHouse x={30} z={-145} scale={0.72} wall="#d5c5a8" roof="#65433b" />
    </group>
  )
}
