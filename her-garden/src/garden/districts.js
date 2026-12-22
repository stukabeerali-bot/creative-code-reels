import { PATH } from '../world/terrain.js'

// Six separate Dutch-style flower parcels. Each is large enough to feel like
// a destination of its own, with curved crop rows, headlands and water channels.
export const SIGNPOST_HUB = { x: 0, z: 14 }
export const signboardTargets = new Set()

export const GARDEN_DISTRICTS = [
  {
    key: 'redRose', title: 'Red Rose Garden', signTitle: 'RED ROSE GARDEN',
    x: -36, z: 22, width: 36, depth: 54, rows: 42, plantSpacing: 0.74,
    rowAmplitude: 1.18, entrySide: 'east', direction: 'left',
    color: '#963c48', text: '#fff8f3',
  },
  {
    key: 'blackRose', title: 'Black Rose Garden', signTitle: 'BLACK ROSE GARDEN',
    x: 36, z: 22, width: 36, depth: 54, rows: 42, plantSpacing: 0.74,
    rowAmplitude: 1.18, entrySide: 'west', direction: 'right',
    color: '#3b2634', text: '#fff8f3',
  },
  {
    key: 'pinkRose', title: 'Pink Rose Garden', signTitle: 'PINK ROSE GARDEN',
    x: -36, z: -43, width: 36, depth: 54, rows: 42, plantSpacing: 0.74,
    rowAmplitude: 1.18, entrySide: 'east', direction: 'left',
    color: '#b85c7c', text: '#fff8fa',
  },
  {
    key: 'whiteRose', title: 'White Rose Garden', signTitle: 'WHITE ROSE GARDEN',
    x: 36, z: -43, width: 36, depth: 54, rows: 42, plantSpacing: 0.74,
    rowAmplitude: 1.18, entrySide: 'west', direction: 'right',
    color: '#e6d9c6', text: '#493941',
  },
  {
    key: 'whiteTulip', title: 'White Tulip Garden', signTitle: 'WHITE TULIP GARDEN',
    x: -36, z: -108, width: 36, depth: 54, rows: 48, plantSpacing: 0.66,
    rowAmplitude: 1.34, entrySide: 'east', direction: 'left',
    color: '#e9e0d1', text: '#493941',
  },
  {
    key: 'pinkTulip', title: 'Pink Tulip Garden', signTitle: 'PINK TULIP GARDEN',
    x: 36, z: -108, width: 36, depth: 54, rows: 48, plantSpacing: 0.66,
    rowAmplitude: 1.34, entrySide: 'west', direction: 'right',
    color: '#bf7395', text: '#fff8fa',
  },
]

export function fieldRowCount(district, density = 1) {
  const detailFactor = 0.65 + density * 0.35
  return Math.max(24, Math.round(district.rows * detailFactor))
}

// Rounded, gently tapered ends keep the six flower varieties distinct without
// making the planting beds read as hard-edged rectangular blocks.
export function fieldEdgeInset(district, z, extra = 0) {
  const radius = 7.5 + extra
  const depthFromEnd = district.depth * 0.5 + extra - Math.abs(z - district.z)
  if (depthFromEnd >= radius) return 0
  if (depthFromEnd <= 0) return district.width * 0.5 + extra
  const cornerDepth = radius - depthFromEnd
  return radius - Math.sqrt(Math.max(0, radius * radius - cornerDepth * cornerDepth))
}

export function insideRoundedField(district, x, z, margin = 0) {
  const halfDepth = district.depth * 0.5 + margin
  if (Math.abs(z - district.z) > halfDepth) return false
  const inset = fieldEdgeInset(district, z, margin)
  return Math.abs(x - district.x) <= district.width * 0.5 + margin - inset
}

export function districtEntrance(district) {
  const halfWidth = district.width * 0.5
  return {
    x: district.x + (district.entrySide === 'east' ? halfWidth : -halfWidth),
    z: district.z,
  }
}

// Deterministic smooth offset used by both the individual flowers and the soil furrows.
export function curvedRowOffset(u, row, amplitude = 1.18) {
  const phase = row * 0.035
  return Math.sin(u * Math.PI * 2 + phase) * amplitude
    + Math.sin(u * Math.PI * 4 + phase * 0.55) * amplitude * 0.18
}

export function isInsideFlowerDistrict(x, z, margin = 0) {
  return GARDEN_DISTRICTS.some((district) => insideRoundedField(district, x, z, margin))
}

function closestPathPoint(x, z) {
  let best = null
  let bestT = 0
  let bestSq = Infinity
  const samples = 1200
  for (let i = 0; i <= samples; i++) {
    const t = i / samples
    const p = PATH.getPointAt(t)
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < bestSq) {
      bestSq = d
      bestT = t
      best = p
    }
  }
  return { point: best, t: bestT, distance: Math.sqrt(bestSq) }
}

export function districtDistance(district) {
  const hub = closestPathPoint(SIGNPOST_HUB.x, SIGNPOST_HUB.z)
  const entrance = districtEntrance(district)
  const target = closestPathPoint(entrance.x, entrance.z)
  const alongTrail = Math.abs(target.t - hub.t) * PATH.getLength()
  return Math.max(1, Math.round(hub.distance + alongTrail + target.distance))
}

export function districtCameraTarget(district) {
  const entrance = districtEntrance(district)
  const inward = district.entrySide === 'east' ? -1 : 1
  return {
    // Arrive near the front edge and look down the full length of the flower rows.
    x: district.x,
    z: district.z + district.depth * 0.5 - 4.5,
    yaw: 0,
    zoom: 11.5,
    pitch: 0.28,
    gardenKey: district.key,
    gardenTitle: district.title,
  }
}
