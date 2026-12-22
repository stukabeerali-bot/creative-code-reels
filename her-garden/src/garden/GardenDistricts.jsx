import { useMemo } from 'react'
import * as THREE from 'three'
import { heightAt, PATH } from '../world/terrain'
import { GARDEN_DISTRICTS, SIGNPOST_HUB, districtDistance } from './districts'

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
    bevelSegments: 2,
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
  gradient.addColorStop(0.52, district.color)
  gradient.addColorStop(1, '#211a20')
  ctx.fillStyle = gradient
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.lineWidth = 9
  ctx.strokeStyle = 'rgba(255, 245, 230, 0.86)'
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(32, 20, 24, 0.6)'
  ctx.stroke()
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = district.text
  ctx.shadowColor = 'rgba(0,0,0,0.3)'
  ctx.shadowBlur = 4
  ctx.font = 'bold 43px Georgia, serif'
  ctx.fillText(district.signTitle, 530, 95, 650)
  ctx.shadowBlur = 2
  ctx.font = '600 29px Arial, sans-serif'
  ctx.fillText(`${districtDistance(district)} m  ·  THIS WAY`, 530, 167, 560)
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
    roughness: 0.78,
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
    <group position={[0, y, 0.08]}>
      <mesh geometry={geometry} material={wood} />
      <mesh position={[0, 0, 0.22]} material={face}>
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
      <mesh position={[0, 2.8, 0]}>
        <cylinderGeometry args={[0.12, 0.18, 5.6, 16]} />
        <primitive object={postMaterial} attach="material" />
      </mesh>
      <mesh position={[0, 5.68, 0]}>
        <sphereGeometry args={[0.22, 18, 12]} />
        <primitive object={capMaterial} attach="material" />
      </mesh>
      <mesh position={[0, 5.98, 0]}>
        <sphereGeometry args={[0.12, 16, 10]} />
        <primitive object={capMaterial} attach="material" />
      </mesh>
      {GARDEN_DISTRICTS.map((district, index) => (
        <DirectionBoard key={district.key} district={district} y={levels[index]} />
      ))}
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.52, 0.62, 0.24, 20]} />
        <meshStandardMaterial color="#7a6650" roughness={0.94} />
      </mesh>
    </group>
  )
}

function findTrailPoint(x, z) {
  const points = PATH.getSpacedPoints(260)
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

function GardenBed({ district }) {
  const ground = heightAt(district.x, district.z)
  const innerSide = district.direction === 'left' ? 1 : -1
  const entranceX = district.x + innerSide * district.width * 0.5
  const trail = findTrailPoint(entranceX + innerSide * 2, district.z)
  const dx = entranceX - trail.x
  const dz = district.z - trail.z
  const pathLength = Math.hypot(dx, dz)
  const pathRotation = Math.atan2(-dz, dx)
  const soilMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#294629', roughness: 1 }), [])
  const woodMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#704a31', roughness: 0.86 }), [])
  const postMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#a5764c', roughness: 0.82 }), [])
  const width = district.width
  const depth = district.depth
  const railY = ground + 0.25
  const postY = ground + 0.48
  const gateWidth = 3.8
  const sideSegment = (depth - gateWidth) * 0.5

  return (
    <group>
      <mesh position={[district.x, ground - 0.08, district.z]} receiveShadow>
        <boxGeometry args={[width + 0.5, 0.14, depth + 0.5]} />
        <primitive object={soilMaterial} attach="material" />
      </mesh>

      {/* Neat low timber edging makes each single-flower bed read as its own garden. */}
      <mesh position={[district.x, railY, district.z - depth * 0.5]} material={woodMaterial}>
        <boxGeometry args={[width, 0.38, 0.22]} />
      </mesh>
      <mesh position={[district.x, railY, district.z + depth * 0.5]} material={woodMaterial}>
        <boxGeometry args={[width, 0.38, 0.22]} />
      </mesh>
      <mesh position={[district.x - innerSide * width * 0.5, railY, district.z]} material={woodMaterial}>
        <boxGeometry args={[0.22, 0.38, depth]} />
      </mesh>
      <mesh position={[entranceX, railY, district.z - (gateWidth + sideSegment) * 0.5]} material={woodMaterial}>
        <boxGeometry args={[0.22, 0.38, sideSegment]} />
      </mesh>
      <mesh position={[entranceX, railY, district.z + (gateWidth + sideSegment) * 0.5]} material={woodMaterial}>
        <boxGeometry args={[0.22, 0.38, sideSegment]} />
      </mesh>

      {[
        [-width * 0.5, -depth * 0.5], [width * 0.5, -depth * 0.5],
        [-width * 0.5, depth * 0.5], [width * 0.5, depth * 0.5],
        [innerSide * width * 0.5, -gateWidth * 0.5],
        [innerSide * width * 0.5, gateWidth * 0.5],
      ].map(([ox, oz], index) => (
        <mesh key={index} position={[district.x + ox, postY, district.z + oz]} material={postMaterial}>
          <boxGeometry args={[0.3, 0.92, 0.3]} />
        </mesh>
      ))}

      {pathLength > 1.5 && (
        <group position={[(entranceX + trail.x) * 0.5, ground - 0.015, (district.z + trail.z) * 0.5]} rotation={[0, pathRotation, 0]}>
          <mesh receiveShadow>
            <boxGeometry args={[Math.max(1, pathLength), 0.065, 2.8]} />
            <meshStandardMaterial color="#b7a58b" roughness={1} />
          </mesh>
          <mesh position={[0, 0.036, 0]}>
            <boxGeometry args={[Math.max(1, pathLength), 0.012, 0.12]} />
            <meshStandardMaterial color="#e5d8c5" roughness={1} />
          </mesh>
        </group>
      )}
    </group>
  )
}

export default function GardenDistricts() {
  return (
    <group>
      {GARDEN_DISTRICTS.map((district) => (
        <GardenBed key={district.key} district={district} />
      ))}
      <MainSignpost />
    </group>
  )
}
