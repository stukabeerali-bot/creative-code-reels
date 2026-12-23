import { useMemo } from 'react'
import * as THREE from 'three'
import { rng } from './terrain'
import { GARDENS, PLAZA_R, U0, U1, PATH_HALF, halfWidth, rowOffsets, toWorld, FIELD_ROWS, BLOOMS, FIELDS, FIELD_U0, FIELD_U1, MILL_U, RING_R, OPEN_GAPS, DISTANT_FIELDS, dirOf } from './layout'

const EXTENT = 58 // the detailed ground covers [-EXTENT, EXTENT] metres

function speckle(g, R, size, n, colours, r0, r1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colours[Math.floor(R() * colours.length)]
    g.beginPath()
    g.arc(R() * size, R() * size, r0 + R() * r1, 0, Math.PI * 2)
    g.fill()
  }
}
function texture(canvas) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** lawn, dark soil beds, planting rows, gravel paths and the paved plaza */
function estateTexture(size) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d'), R = rng(5), k = size / (EXTENT * 2)
  const P = (x, z) => [(x + EXTENT) * k, (z + EXTENT) * k]
  g.fillStyle = '#6a9a3e'
  g.fillRect(0, 0, size, size)
  speckle(g, R, size, size * 14, ['#5f8d37', '#74a645', '#598433', '#80ab4a'], 0.6, size / 900)

  const line = (pts, width, style) => {
    g.strokeStyle = style; g.lineWidth = width * k; g.lineJoin = g.lineCap = 'round'
    g.beginPath()
    pts.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))))
    g.stroke()
  }
  const curve = (garden, v, a = U0, b = U1, limit = true) => {
    const pts = []
    for (let u = a; u <= b + 0.01; u += 0.5) if (!limit || Math.abs(v) < halfWidth(u) - 0.3) pts.push(toWorld(garden, u, v))
    return pts
  }
  for (const garden of GARDENS) {
    // the bed: dark soil
    const edge = []
    for (let u = U0; u <= U1; u += 0.5) edge.push(toWorld(garden, u, halfWidth(u)))
    for (let u = U1; u >= U0; u -= 0.5) edge.push(toWorld(garden, u, -halfWidth(u)))
    g.fillStyle = '#35251a'
    g.beginPath()
    edge.forEach(([x, z], i) => (i ? g.lineTo(...P(x, z)) : g.moveTo(...P(x, z))))
    g.closePath(); g.fill()
    line([...edge, edge[0]], 0.28, '#8a7355')
    for (const v of rowOffsets()) {
      const pts = curve(garden, v)
      if (pts.length < 2) continue
      line(pts, 0.62, '#24170f')
      line(pts, 0.26, '#2f3a18')
    }
    // the walking path down the middle
    const mid = curve(garden, 0, PLAZA_R + 1.2, U1 - 0.5, false)
    line(mid, PATH_HALF * 2, '#8f7a58')
    line(mid, PATH_HALF * 2 - 0.3, '#cdb891')
  }
  // the road round the windmill fields, and the paths that lead out to it
  const ring = Array.from({ length: 181 }, (_, i) => dirOf(i * 2).map((n) => n * RING_R))
  line(ring, 1.6, '#cdb891')
  for (const angle of OPEN_GAPS) line([9.4, RING_R].map((r) => dirOf(angle).map((n) => n * r)), 1.3, '#cdb891')
  // ring path and plaza
  const disc = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(...P(0, 0), r * k, 0, Math.PI * 2); g.fill() }
  disc(9.6, '#8f7a58'); disc(9.4, '#cdb891'); disc(8.1, '#6c9a3c')
  disc(PLAZA_R + 0.2, '#8d6f55'); disc(PLAZA_R, '#b98c6a')
  for (let r = 0.55; r < PLAZA_R; r += 0.45) {          // herringbone-like rings of clay bricks
    const n = Math.floor((Math.PI * 2 * r) / 0.55)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r
      line([[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a + 0.42 / r) * r, Math.sin(a + 0.42 / r) * r]], 0.34, ['#a9684c', '#b87a58', '#9c5f48', '#c08662'][Math.floor(R() * 4)])
    }
  }
  for (const garden of GARDENS) line([[0, 0], [1, 2]].map(([i]) => toWorld(garden, i ? 11 : PLAZA_R - 0.2, 0)), PATH_HALF * 1.7, '#cdb891')
  speckle(g, R, size, size * 6, ['rgba(0,0,0,.14)', 'rgba(255,240,210,.14)'], 0.5, size / 1400)
  // fade the edge of this square away into the countryside lawn
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createRadialGradient(...P(0, 0), 55.6 * k, ...P(0, 0), EXTENT * k)
  fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, size, size)
  return texture(c)
}

/** the countryside beyond: meadows, and tulip fields in long stripes past the canals */
function countryTexture(size = 2048, half = 420) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d'), R = rng(17), k = size / (half * 2)
  g.fillStyle = '#6a9a3e'
  g.fillRect(0, 0, size, size)
  speckle(g, R, size, 60000, ['#5f8d37', '#74a645', '#649339', '#72a042'], 0.5, 1.1)
  const colours = ['#d7263d', '#f49ac1', '#f7f3e8', '#ffcc29', '#8e44ad', '#f46036', '#e0487e']
  for (const field of DISTANT_FIELDS) {
    g.save()
    g.translate((field.x + half) * k, (field.z + half) * k)
    if (field.turned) g.rotate(Math.PI / 2)
    const s = field.size * k
    g.fillStyle = '#4a3424'
    g.fillRect(-s / 2, -s / 2, s, s)
    for (let i = 0, y = -s / 2 + 2; y < s / 2 - 3; y += 7, i++) {
      g.fillStyle = colours[(field.base + Math.floor(i / 3)) % colours.length]
      g.fillRect(-s / 2 + 2, y, s - 4, 4.6)
    }
    g.restore()
  }
  return texture(c)
}

/** one windmill field: a soil row in each flower's colour, and a path up to the windmill */
const BOX = { w: 39, u0: FIELD_U0 - 1, u1: FIELD_U1 + 2 }
function fieldTexture() {
  const k = 20, { w, u0, u1 } = BOX
  const c = document.createElement('canvas')
  c.width = w * k; c.height = (u1 - u0) * k
  const g = c.getContext('2d'), R = rng(8)
  const rect = (v, a, b, wide, fill) => { g.fillStyle = fill; g.fillRect((v - wide / 2 + w / 2) * k, (u1 - b) * k, wide * k, (b - a) * k) }
  for (const row of FIELD_ROWS) {
    rect(row.v, FIELD_U0 + 0.4, FIELD_U1 + 0.4, 1.17, '#35251a')
    g.globalAlpha = 0.45
    rect(row.v, FIELD_U0 + 0.8, FIELD_U1, 0.55, BLOOMS[row.bloom].color)
    g.globalAlpha = 1
  }
  rect(0, u0, MILL_U, 2.8, '#cdb891')
  g.fillStyle = '#cdb891'
  g.beginPath(); g.arc((w / 2) * k, (u1 - MILL_U) * k, 5.4 * k, 0, Math.PI * 2); g.fill()
  speckle(g, R, c.height, 9000, ['rgba(0,0,0,.14)', 'rgba(255,240,210,.14)'], 0.5, 1.5)
  return texture(c)
}

export function Ground({ size }) {
  const estate = useMemo(() => estateTexture(size), [size])
  const country = useMemo(() => countryTexture(), [])
  const field = useMemo(fieldTexture, [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.03}>
        <planeGeometry args={[840, 840]} />
        <meshLambertMaterial map={country} />
      </mesh>
      {FIELDS.map((f) => (
        <group key={f.id} rotation-y={(-f.angle * Math.PI) / 180}>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, -(BOX.u0 + BOX.u1) / 2]}>
            <planeGeometry args={[BOX.w, BOX.u1 - BOX.u0]} />
            <meshLambertMaterial map={field} alphaTest={0.5} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
        </group>
      ))}
      <mesh rotation-x={-Math.PI / 2} renderOrder={-2}>
        <planeGeometry args={[EXTENT * 2, EXTENT * 2]} />
        <meshLambertMaterial map={estate} transparent />
      </mesh>
    </group>
  )
}
