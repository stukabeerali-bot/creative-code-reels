import { PATH } from '../world/terrain.js'

// The centre lane follows the original garden trail. Each destination is a
// separate rectangular field, like the long parcel pattern of Dutch bulb farms.
export const SIGNPOST_HUB = { x: 0, z: 14 }

export const GARDEN_DISTRICTS = [
  {
    key: 'redRose',
    title: 'Red Rose Garden',
    signTitle: 'RED ROSE GARDEN',
    x: -33, z: 19, width: 28, depth: 40,
    rows: 16, plantSpacing: 0.84,
    entrySide: 'east', direction: 'left',
    color: '#913a45', text: '#fff8f3',
  },
  {
    key: 'blackRose',
    title: 'Black Rose Garden',
    signTitle: 'BLACK ROSE GARDEN',
    x: 33, z: 19, width: 28, depth: 40,
    rows: 16, plantSpacing: 0.84,
    entrySide: 'west', direction: 'right',
    color: '#38313d', text: '#fff8f3',
  },
  {
    key: 'pinkRose',
    title: 'Pink Rose Garden',
    signTitle: 'PINK ROSE GARDEN',
    x: -33, z: -30, width: 28, depth: 40,
    rows: 16, plantSpacing: 0.84,
    entrySide: 'east', direction: 'left',
    color: '#b45d7b', text: '#fff8fa',
  },
  {
    key: 'whiteTulip',
    title: 'White Tulip Garden',
    signTitle: 'WHITE TULIP GARDEN',
    x: 33, z: -30, width: 28, depth: 40,
    rows: 24, plantSpacing: 0.66,
    entrySide: 'west', direction: 'right',
    color: '#e8dfcf', text: '#493941',
  },
  {
    key: 'pinkTulip',
    title: 'Pink Tulip Garden',
    signTitle: 'PINK TULIP GARDEN',
    x: -33, z: -80, width: 28, depth: 40,
    rows: 24, plantSpacing: 0.66,
    entrySide: 'east', direction: 'left',
    color: '#bd7294', text: '#fff8fa',
  },
]

export function districtEntrance(district) {
  const halfWidth = district.width * 0.5
  return {
    x: district.x + (district.entrySide === 'east' ? halfWidth : -halfWidth),
    z: district.z,
  }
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

// Approximate walking distance: along the central trail, plus the branch path
// from the trail to the actual field entrance. Units are the garden's metres.
export function districtDistance(district) {
  const hub = closestPathPoint(SIGNPOST_HUB.x, SIGNPOST_HUB.z)
  const entrance = districtEntrance(district)
  const target = closestPathPoint(entrance.x, entrance.z)
  const alongTrail = Math.abs(target.t - hub.t) * PATH.getLength()
  return Math.round(hub.distance + alongTrail + target.distance)
}

export function districtCameraTarget(district) {
  const entrance = districtEntrance(district)
  const insideSign = district.entrySide === 'east' ? -1 : 1
  return {
    x: entrance.x + insideSign * 1.5,
    z: district.z,
    yaw: district.entrySide === 'east' ? Math.PI / 2 : -Math.PI / 2,
    zoom: 8.5,
    pitch: 0.12,
    gardenKey: district.key,
    gardenTitle: district.title,
  }
}
