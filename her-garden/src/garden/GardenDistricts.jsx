import { useMemo } from 'react'
import * as THREE from 'three'
import { heightAt, PATH } from '../world/terrain'
import { useValley } from '../store'
import { GARDEN_DISTRICTS, SIGNPOST_HUB, districtDistance, districtEntrance, districtCameraTarget } from './districts'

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

  const visitGarden = (event) => {
    event.stopPropagation()
    if (new URLSearchParams(window.location.search).get('capture') === '1') window.__GARDEN_SIGN_CLICK__ = district.key
    const target = districtCameraTarget(district)
    useValley.getState().set({
      teleportTarget: target,
      viewMode: 'walk',
      focus: null,
      selectedRabbit: null,
      rabbitAction: null,
      movement: { x: 0, y: 0 },
    })
  }

  const showPointer = () => { document.body.style.cursor = 'pointer' }
  const clearPointer = () => { document.body.style.cursor = '' }

  return (
    <group
      position={[0, y, 0.08]}
      onPointerOver={(event) => { event.stopPropagation(); showPointer() }}
      onPointerOut={(event) => { event.stopPropagation(); clearPointer() }}
    >
      <mesh geometry={geometry} material={wood} onPointerDown={visitGarden} />
      <mesh position={[0, 0, 0.22]} material={face} onPointerDown={visitGarden}>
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
  const levels = [5.45, 4.55, 3.65, 2.75, 1.85]

  return (
    <group position={[SIGNPOST_HUB.x, heightAt(SIGNPOST_HUB.x, SIGNPOST_HUB.z), SIGNPOST_HUB.z]}>
      <mesh position={[0, 2.8, 0]} material={postMaterial}>
        <cylinderGeometry args={[0.12, 0.18, 5.6, 16]} />
      </mesh>
      <mesh position={[0, 5.68, 0]} material={capMaterial}>
        <sphereGeometry args={[0.22, 18, 12]} />
      </mesh>
      <mesh position={[0, 5.98, 0]} material={capMaterial}>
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

function makeFurrowGeometry(district, ground) {
  const positions = []
  const indices = []
  const rowCount = district.rows - 1
  const sideMargin = 1.25
  const rowPitch = (district.width - sideMargin * 2) / district.rows
  const segments = Math.max(48, Math.round(district.depth * 1.5))
  const zStart = -district.depth * 0.5 + 1.6
  const zEnd = district.depth * 0.5 - 1.6

  for (let row = 0; row < rowCount; row++) {
    const x = -district.width * 0.5 + sideMargin + rowPitch * (row + 1)
    const base = positions.length / 3
    for (let j = 0; j <= segments; j++) {
      const z = zStart + (zEnd - zStart) * (j / segments)
      const y = heightAt(district.x + x, district.z + z) - ground + 0.035
      positions.push(x - 0.065, y, z, x + 0.065, y, z)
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

function GardenBed({ district }) {
  const ground = heightAt(district.x, district.z)
  const innerSide = district.entrySide === 'east' ? 1 : -1
  const entrance = districtEntrance(district)
  const trail = findTrailPoint(entrance.x + innerSide * 2, entrance.z)
  const dx = entrance.x - trail.x
  const dz = entrance.z - trail.z
  const pathLength = Math.hypot(dx, dz)
  const pathRotation = Math.atan2(-dz, dx)

  const soilGeometry = useMemo(() => makeFieldSoilGeometry(district, ground), [district, ground])
  const furrowGeometry = useMemo(() => makeFurrowGeometry(district, ground), [district, ground])
  const soil = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#493b2e', roughness: 1,
  }), [])
  const furrow = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#302a21', roughness: 1,
  }), [])
  const headland = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#a99473', roughness: 1,
  }), [])
  const grassBank = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#55734a', roughness: 1,
  }), [])
  const water = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#345f63', roughness: 0.24, metalness: 0.08,
  }), [])

  const width = district.width
  const depth = district.depth
  const x0 = district.x - width * 0.5 + 1.25
  const rowPitch = (width - 2.5) / district.rows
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

export default function GardenDistricts() {
  return (
    <group>
      <MainFarmLane />
      {GARDEN_DISTRICTS.map((district) => (
        <GardenBed key={district.key} district={district} />
      ))}
      <MainSignpost />
    </group>
  )
}
