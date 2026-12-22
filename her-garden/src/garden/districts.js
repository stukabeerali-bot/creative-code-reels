import { PATH } from '../world/terrain.js'

// Six separate flower parcels arranged around a central Dutch farm lane.
// Each parcel has its own monoculture, curved crop rows, drainage edge and approach.
export const SIGNPOST_HUB = { x: 0, z: 14 }

// Only these signboard groups participate in cursor and click raycasts.
// Avoid raycasting thousands of flower instances on every pointer movement.
export const signboardTargets = new Set()

export const GARDEN_DISTRICTS = [
  {
    key: 'redRose', title: 'Red Rose Garden', signTitle: 'RED ROSE GARDEN',
    x: -37, z: 22, width: 32, depth: 44, rows: 48, plantSpacing: 0.52,
    rowAmplitude: 0.82, entrySide: 'east', direction: 'left',
    color: '#963c48', text: '#fff8f3',
  },
  {
    key: 'blackRose', title: 'Black Rose Garden', signTitle: 'BLACK ROSE GARDEN',
    x: 37, z: 22, width: 32, depth: 44, rows: 48, plantSpacing: 0.52,
    rowAmplitude: 0.82, entrySide: 'west', direction: 'right',
    color: '#3b2634', text: '#fff8f3',
  },
  {
    key: 'pinkRose', title: 'Pink Rose Garden', signTitle: 'PINK ROSE GARDEN',
    x: -37, z: -31, width: 32, depth: 44, rows: 48, plantSpacing: 0.52,
    rowAmplitude: 0.82, entrySide: 'east', direction: 'left',
    color: '#b85c7c', text: '#fff8fa',
  },
  {
    key: 'whiteRose', title: 'White Rose Garden', signTitle: 'WHITE ROSE GARDEN',
    x: 37, z: -31, width: 32, depth: 44, rows: 48, plantSpacing: 0.52,
    rowAmplitude: 0.82, entrySide: 'west', direction: 'right',
    color: '#e6d9c6', text: '#493941',
  },
  {
    key: 'whiteTulip', title: 'White Tulip Garden', signTitle: 'WHITE TULIP GARDEN',
    x: -37, z: -84, width: 32, depth: 44, rows: 56, plantSpacing: 0.46,
    rowAmplitude: 0.92, entrySide: 'east', direction: 'left',
    color: '#e9e0d1', text: '#493941',
  },
  {
    key: 'pinkTulip', title: 'Pink Tulip Garden', signTitle: 'PINK TULIP GARDEN',
    x: 37, z: -84, width: 32, depth: 44, rows: 56, plantSpacing: 0.46,
    rowAmplitude: 0.92, entrySide: 'west', direction: 'right',
    color: '#bf7395', text: '#fff8fa',
  },
]

export function districtEntrance(district) {
  const halfWidth = district.width * 0.5
  return {
    x: district.x + (district.entrySide === 'east' ? halfWidth : -halfWidth),
    z: district.z,
  }
}

// The row curve is shared by the individual flower instances and the visible soil furrows.
export function curvedRowOffset(u, row, amplitude = 0.82) {
  const phase = row * 0.035
  return Math.sin(u * Math.PI * 2 + phase) * amplitude
    + Math.sin(u * Math.PI * 4 + phase * 0.55) * amplitude * 0.18
}

export function isInsideFlowerDistrict(x, z, margin = 0) {
  return GARDEN_DISTRICTS.some((district) =>
    Math.abs(x - district.x) <= district.width * 0.5 + margin &&
    Math.abs(z - district.z) <= district.depth * 0.5 + margin
  )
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

// Approximate walking distance along the farm lane plus the branch to the field entrance.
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
    x: entrance.x + inward * 2.6,
    z: district.z,
    yaw: district.entrySide === 'east' ? Math.PI / 2 : -Math.PI / 2,
    zoom: 10.5,
    pitch: 0.1,
    gardenKey: district.key,
    gardenTitle: district.title,
  }
}
