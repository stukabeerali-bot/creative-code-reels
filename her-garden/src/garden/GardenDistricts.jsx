import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, PATH } from '../world/terrain'
import { useValley } from '../store'
import { GARDEN_DISTRICTS, SIGNPOST_HUB, districtDistance, districtEntrance, districtCameraTarget, curvedRowOffset, signboardTargets, fieldRowCount } from './districts'

const CAPTURE_MODE = new URLSearchParams(window.location.search).get('capture') === '1'
const SIGNBOARD_LEVELS = [6.1, 5.2, 4.3, 3.4, 2.5, 1.6]

function arrowShape(direction) {
  const shape = new THREE.Shape()
  if (direction === 'left') {
    shape.moveTo(-2.2, 0)
    shape.lineTo(-1.5, 0.49)
    shape.lineTo(2.12, 0.49)
    shape.lineTo(2.12, -0.49)
    shape.lineTo(-1.5, -0.49)
  } else {
    shape.moveTo(-2.12, 0.49)
    shape.lineTo(1.5, 0.49)
    shape.lineTo(2.2, 0)
    shape.lineTo(1.5, -0.49)
    shape.lineTo(-2.12, -0.49)
  }
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
  })
}

function arrowTexture(district) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const left = district.direction === 'left'
  ctx.save()
  ctx.shadowColor = 'rgba(15, 10, 12, 0.4)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 8
  ctx.beginPath()
  if (left) {
    ctx.moveTo(18, 128)
    ctx.lineTo(188, 22)
    ctx.lineTo(1000, 22)
    ctx.lineTo(1000, 234)
    ctx.lineTo(188, 234)
  } else {
    ctx.moveTo(24, 22)
    ctx.lineTo(836, 22)
    ctx.lineTo(1006, 128)
    ctx.lineTo(836, 234)
    ctx.lineTo(24, 234)
  }
  ctx.closePath()
  const gradient = ctx.createLinearGradient(0, 18, 0, 238)
  gradient.addColorStop(0, district.color)
  gradient.addColorStop(0.55, district.color)
  gradient.addColorStop(1, '#211a20')
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 9
  ctx.strokeStyle = 'rgba(255, 245, 230, 0.9)'
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(32, 20, 24, 0.65)'
  ctx.stroke()
  ctx.restore()

  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = district.text
  ctx.shadowColor = 'rgba(0,0,0,0.35)'
  ctx.shadowBlur = 4
  ctx.font = 'bold 43px Georgia, serif'
  ctx.fillText(district.signTitle, 530, 94, 650)
  ctx.shadowBlur = 2
  ctx.font = '600 27px Arial, sans-serif'
  ctx.fillText(`ABOUT ${districtDistance(district)} m  ·  CLICK TO VISIT`, 530, 168, 650)
  ctx.restore()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function DirectionBoard({ district, y }) {
  const groupRef = useRef(null)
  useEffect(() => {
    const group = groupRef.current
    if (!group) return
    signboardTargets.add(group)
    return () => signboardTargets.delete(group)
  }, [])

  const geometry = useMemo(() => arrowShape(district.direction), [district.direction])
  const texture = useMemo(() => arrowTexture(district), [district])
  const wood = useMemo(() => new THREE.MeshStandardMaterial({
    color: district.color,
    roughness: 0.74,
    metalness: 0.02,
  }), [district.color])
  const face = useMemo(() => new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
    toneMapped: false,
  }), [texture])

  return (
    <group ref={groupRef} position={[0, y, 0.08]}>
      <mesh geometry={geometry} material={wood} userData={{ gardenKey: district.key }} />
      <mesh position={[0, 0, 0.22]} material={face} userData={{ gardenKey: district.key }}>
        <planeGeometry args={[4.38, 1.04]} />
      </mesh>
      <mesh position={[-1.82, 0, 0.22]}>
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshStandardMaterial color="#f2d5a6" metalness={0.55} roughness={0.32} />
      </mesh>
      <mesh position={[1.82, 0, 0.22]}>
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshStandardMaterial color="#f2d5a6" metalness={0.55} roughness={0.32} />
      </mesh>
    </group>
  )
}

function MainSignpost() {
  const postMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#59402e', roughness: 0.72, metalness: 0.12,
  }), [])
  const capMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#d0ac70', roughness: 0.38, metalness: 0.55,
  }), [])
  const levels = SIGNBOARD_LEVELS

  return (
    <group position={[SIGNPOST_HUB.x, heightAt(SIGNPOST_HUB.x, SIGNPOST_HUB.z), SIGNPOST_HUB.z]}>
      <mesh position={[0, 2.8, 0]} material={postMaterial}>
        <cylinderGeometry args={[0.12, 0.18, 5.6, 16]} />
      </mesh>
      <mesh position={[0, 7.2, 0]} material={capMaterial}>
        <sphereGeometry args={[0.22, 18, 12]} />
      </mesh>
      <mesh position={[0, 7.5, 0]} material={capMaterial}>
        <sphereGeometry args={[0.12, 16, 10]} />
      </mesh>
      {GARDEN_DISTRICTS.map((district, index) => (
        <DirectionBoard key={district.key} district={district} y={levels[index]} />
      ))}
      <mesh position={[0, 0.035, 0]}>
        <cylinderGeometry args={[3.25, 3.45, 0.07, 40]} />
        <meshStandardMaterial color="#ab997f" roughness={1} />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.58, 0.68, 0.2, 24]} />
        <meshStandardMaterial color="#7a6650" roughness={0.94} />
      </mesh>
    </group>
  )
}

function findTrailPoint(x, z) {
  const points = PATH.getSpacedPoints(700)
  let best = points[0]
  let bestDistance = Infinity
  for (const point of points) {
    const distance = (point.x - x) ** 2 + (point.z - z) ** 2
    if (distance < bestDistance) {
      bestDistance = distance
      best = point
    }
  }
  return best
}

function makeTrailRibbon() {
  const points = PATH.getSpacedPoints(500)
  const positions = []
  const indices = []
  const halfWidth = 1.7
  points.forEach((point, index) => {
    const tangent = PATH.getTangentAt(index / (points.length - 1)).normalize()
    const sideX = -tangent.z
    const sideZ = tangent.x
    const y = heightAt(point.x, point.z) + 0.035
    positions.push(
      point.x + sideX * halfWidth, y, point.z + sideZ * halfWidth,
      point.x - sideX * halfWidth, y, point.z - sideZ * halfWidth,
    )
    if (index < points.length - 1) {
      const a = index * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function MainFarmLane() {
  const geometry = useMemo(makeTrailRibbon, [])
  const material = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#b9a88e', roughness: 1, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: -1,
  }), [])
  return <mesh geometry={geometry} material={material} receiveShadow />
}

function makeFieldSoilGeometry(district, ground) {
  const nx = Math.max(28, Math.round(district.width * 1.2))
  const nz = Math.max(36, Math.round(district.depth * 1.2))
  const positions = []
  const indices = []
  for (let iz = 0; iz <= nz; iz++) {
    const z = -district.depth * 0.5 + (iz / nz) * district.depth
    for (let ix = 0; ix <= nx; ix++) {
      const x = -district.width * 0.5 + (ix / nx) * district.width
      positions.push(x, heightAt(district.x + x, district.z + z) - ground + 0.022, z)
      if (ix < nx && iz < nz) {
        const a = iz * (nx + 1) + ix
        const b = a + 1
        const c = a + nx + 1
        const d = c + 1
        indices.push(a, c, b, c, d, b)
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

function makeFurrowGeometry(district, ground, rowCount) {
  const positions = []
  const indices = []
  const endMargin = 1.55
  const xStart = -district.width * 0.5 + 1.55
  const xEnd = district.width * 0.5 - 1.55
  const xLength = xEnd - xStart
  const rowPitch = (district.depth - endMargin * 2) / rowCount
  const segments = Math.max(64, Math.round(district.width * 3))

  // Dark, narrow soil channels lie between the flower rows and follow the
  // exact same smooth curve as the individual plants in layout.js.
  for (let boundary = 0; boundary <= rowCount; boundary++) {
    const baseZ = -district.depth * 0.5 + endMargin + rowPitch * boundary
    const base = positions.length / 3
    for (let j = 0; j <= segments; j++) {
      const u = j / segments
      const x = xStart + xLength * u
      let bend
      if (boundary === 0) bend = curvedRowOffset(u, 0, district.rowAmplitude)
      else if (boundary === rowCount) bend = curvedRowOffset(u, rowCount - 1, district.rowAmplitude)
      else bend = (
        curvedRowOffset(u, boundary - 1, district.rowAmplitude) +
        curvedRowOffset(u, boundary, district.rowAmplitude)
      ) * 0.5
      const z = baseZ + bend
      const y = heightAt(district.x + x, district.z + z) - ground + 0.042
      positions.push(x, y, z - 0.055, x, y, z + 0.055)
      if (j < segments) {
        const a = base + j * 2
        const b = a + 1
        const c = a + 2
        const d = a + 3
        indices.push(a, c, b, c, d, b)
      }
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

function GardenBed({ district, density }) {
  const ground = heightAt(district.x, district.z)
  const innerSide = district.entrySide === 'east' ? 1 : -1
  const entrance = districtEntrance(district)
  const trail = findTrailPoint(entrance.x + innerSide * 2, entrance.z)
  const dx = entrance.x - trail.x
  const dz = entrance.z - trail.z
  const pathLength = Math.hypot(dx, dz)
  const pathRotation = Math.atan2(-dz, dx)

  const rowCount = fieldRowCount(district, density)
  const soilGeometry = useMemo(() => makeFieldSoilGeometry(district, ground), [district, ground])
  const furrowGeometry = useMemo(() => makeFurrowGeometry(district, ground, rowCount), [district, ground, rowCount])
  const soil = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#70523b', roughness: 1,
  }), [])
  const furrow = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#3b2a21', roughness: 1,
  }), [])
  const headland = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#c5ad89', roughness: 1,
  }), [])
  const grassBank = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#55734a', roughness: 1,
  }), [])
  const water = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#4c8990', roughness: 0.28, metalness: 0.06,
  }), [])

  const width = district.width
  const depth = district.depth
  const ditchX = district.x - innerSide * (width * 0.5 + 0.85)
  const bankY = ground + 0.015

  return (
    <group>
      {/* Dark cultivated soil parcel. The individual flowers are planted as rows above it. */}
      <mesh
        position={[district.x, ground, district.z]}
        geometry={soilGeometry}
        material={soil}
        receiveShadow
      />

      {/* One conforming mesh of parallel furrows follows the natural field surface. */}
      <mesh
        position={[district.x, ground, district.z]}
        geometry={furrowGeometry}
        material={furrow}
      />

      {/* Tractor headlands and grass banks divide neighbouring rectangular parcels. */}
      <mesh position={[district.x, bankY, district.z - depth * 0.5 - 0.78]} material={headland}>
        <boxGeometry args={[width + 2.1, 0.055, 1.4]} />
      </mesh>
      <mesh position={[district.x, bankY, district.z + depth * 0.5 + 0.78]} material={headland}>
        <boxGeometry args={[width + 2.1, 0.055, 1.4]} />
      </mesh>
      <mesh position={[ditchX - 0.49, bankY + 0.02, district.z]} material={grassBank}>
        <boxGeometry args={[0.22, 0.12, depth + 3.2]} />
      </mesh>
      <mesh position={[ditchX + 0.49, bankY + 0.02, district.z]} material={grassBank}>
        <boxGeometry args={[0.22, 0.12, depth + 3.2]} />
      </mesh>
      <mesh position={[ditchX, ground - 0.015, district.z]} material={water}>
        <boxGeometry args={[0.72, 0.035, depth + 1.6]} />
      </mesh>

      {/* The farm access path branches from the main lane and enters through a gate in the plot. */}
      {pathLength > 1.5 && (
        <group
          position={[(entrance.x + trail.x) * 0.5, ground + 0.025, (entrance.z + trail.z) * 0.5]}
          rotation={[0, pathRotation, 0]}
        >
          <mesh receiveShadow>
            <boxGeometry args={[Math.max(1, pathLength + 1.8), 0.075, 3.2]} />
            <meshStandardMaterial color="#b8a88e" roughness={1} />
          </mesh>
          <mesh position={[0, 0.041, 0]}>
            <boxGeometry args={[Math.max(1, pathLength + 1.8), 0.014, 0.12]} />
            <meshStandardMaterial color="#e6d8c3" roughness={1} />
          </mesh>
        </group>
      )}

      {/* A low crop marker at the entrance identifies the field without boxing it in. */}
      <group position={[entrance.x - innerSide * 0.85, ground + 0.5, entrance.z]}>
        <mesh>
          <cylinderGeometry args={[0.045, 0.055, 1, 8]} />
          <meshStandardMaterial color="#73533b" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.36, 0.045]}>
          <boxGeometry args={[0.58, 0.2, 0.045]} />
          <meshStandardMaterial color={district.color} roughness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

export default function GardenDistricts({ density = 1 }) {
  const { camera, size } = useThree()

  useFrame(() => {
    if (!CAPTURE_MODE) return
    const rootY = heightAt(SIGNPOST_HUB.x, SIGNPOST_HUB.z)
    const projected = {}
    GARDEN_DISTRICTS.forEach((district, index) => {
      const point = new THREE.Vector3(SIGNPOST_HUB.x, rootY + SIGNBOARD_LEVELS[index], SIGNPOST_HUB.z + 0.3)
      point.project(camera)
      projected[district.key] = {
        x: (point.x * 0.5 + 0.5) * size.width,
        y: (0.5 - point.y * 0.5) * size.height,
      }
    })
    window.__GARDEN_SIGN_POSITIONS__ = projected
  })

  return (
    <group>
      <MainFarmLane />
      {GARDEN_DISTRICTS.map((district) => (
        <GardenBed key={district.key} district={district} density={density} />
      ))}
      <MainSignpost />
    </group>
  )
}
