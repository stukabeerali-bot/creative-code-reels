// The plan of the estate: a central signpost plaza with six single-variety gardens around it.
// Plain JavaScript (no three.js) so it can be checked with `npm test`.
import { rng } from './terrain.js'

export const ATLAS = { cols: 4, leaves: 12 } // day cell of garden g = g.cell, its night twin = g.cell + 1

export const GARDENS = [
  { id: 'red-rose', name: 'Red Rose Garden', kind: 'rose', cell: 0, angle: 330, bend: 1.6, color: '#c4122f', latin: 'Rosa', meaning: 'Deep love',
    facts: ['Red roses have stood for love since ancient times.', 'Roses belong to the same plant family as apples and strawberries.', 'A rose stem has prickles, not true thorns: they grow from its skin.'] },
  { id: 'white-tulip', name: 'White Tulip Garden', kind: 'tulip', cell: 8, angle: 30, bend: -1.6, color: '#f4f1e8', latin: 'Tulipa', meaning: 'Peace and forgiveness',
    facts: ['Tulips keep growing after they are cut, and lean toward the light.', 'Tulips reached the Netherlands from the Ottoman Empire in the 1500s.', 'Tulips close at night and open again in the warmth of day.'] },
  { id: 'pink-rose', name: 'Pink Rose Garden', kind: 'rose', cell: 4, angle: 90, bend: 1.4, color: '#e8739b', latin: 'Rosa', meaning: 'Gratitude and admiration',
    facts: ['Soft pink roses are often given to say thank you.', 'Rose hips, the fruit left after flowering, are rich in vitamin C.', 'Rose water has been made from petals for more than a thousand years.'] },
  { id: 'pink-tulip', name: 'Pink Tulip Garden', kind: 'tulip', cell: 10, angle: 150, bend: -1.4, color: '#f08db4', latin: 'Tulipa', meaning: 'Affection and good wishes',
    facts: ['In the 1630s, "tulip mania" sent Dutch bulb prices soaring.', 'A tulip grows from a bulb planted in autumn for a spring bloom.', 'The Netherlands grows billions of tulip bulbs every year.'] },
  { id: 'black-rose', name: 'Black Rose Garden', kind: 'rose', cell: 2, angle: 210, bend: 1.6, color: '#3a1530', latin: 'Rosa', meaning: 'Mystery and new chapters',
    facts: ['No rose is naturally pure black: the darkest are a very deep red.', "'Black Baccara' is a famous dark rose with a velvet look.", 'Cool weather often makes dark roses look even deeper.'] },
  { id: 'white-rose', name: 'White Rose Garden', kind: 'rose', cell: 6, angle: 270, bend: -1.6, color: '#f7f5ee', latin: 'Rosa', meaning: 'Purity and new beginnings',
    facts: ['White roses are a classic wedding flower.', 'White petals show up beautifully at dusk and in moonlight.', 'Some roses can live and bloom for many decades.'] },
]

// The windmill flower fields: a seventh place to visit, north of the signpost. Stripes of tulips
// in every colour run up to the windmill. Its blooms come after the six garden flowers.
export const FIELD = { id: 'windmill', name: 'Windmill Flower Fields', meaning: 'Tulips in every colour', color: '#ffcc29' }
export const MILL = { x: 0, z: -84 }
export const FIELD_VIEW = { x: 0, z: -56.8, yaw: 0, pitch: 0.06 }
const tulipFact = ['A tulip grows from a bulb planted in autumn for a spring bloom.', 'Dutch windmills pumped water off the land so that fields could be farmed.', 'Tulips close at night and open again in the warmth of day.']
const bloom = (name, cell, color, meaning) => ({ name, kind: 'tulip', cell, color, latin: 'Tulipa', meaning, facts: tulipFact })
export const BLOOMS = [...GARDENS,
  bloom('Yellow Tulip', 14, '#ffcc29', 'Sunshine and cheer'), bloom('Purple Tulip', 16, '#8e44ad', 'Royalty'),
  bloom('Orange Tulip', 18, '#f46036', 'Warmth and energy'), bloom('Red Tulip', 20, '#d7263d', 'A declaration of love'),
  bloom('Pink Tulip', 10, '#f08db4', 'Affection and good wishes'), bloom('White Tulip', 8, '#f4f1e8', 'Peace and forgiveness')]
export const FIELD_ROWS = []   // { x, bloom } : rows run towards the windmill, two of each colour
for (let i = 0; i < 14; i++) for (const side of [1, -1]) FIELD_ROWS.push({ x: side * (2.1 + i * 1.15), bloom: GARDENS.length + (Math.floor(i / 2) % 6) })
export const FIELD_Z = [-56, -97]
export const inField = (x, z) => Math.abs(x) <= 19 && z <= -52 && z >= -104

export function plantField(step = 1) {
  const R = rng(99), flowers = []
  for (const row of FIELD_ROWS) for (let line = -1; line <= 1; line += 2) {
    for (let z = FIELD_Z[0] - R() * 0.3; z > FIELD_Z[1]; z -= 0.36 * step * (0.85 + R() * 0.3)) {
      const x = row.x + line * 0.18 + (R() - 0.5) * 0.12
      if (Math.hypot(x - MILL.x, z - MILL.z) < 5.6) continue
      flowers.push({ x, z, h: 0.52 * (0.82 + R() * 0.34), g: row.bloom, roll: (R() - 0.5) * 0.24, flip: R() < 0.5 ? -1 : 1, seed: R() })
    }
  }
  return flowers
}

/** keeps a visitor on the estate or in the windmill fields, and outside the signpost and windmill */
export function clampWalk(x, z) {
  const push = (cx, cz, r, inside) => {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz)
    if (d > 1e-4 && (inside ? d > r : d < r)) { x = cx + (dx * r) / d; z = cz + (dz * r) / d }
  }
  const field = { z: -76, r: 28 }
  if (Math.hypot(x, z) > WORLD_R && Math.hypot(x, z - field.z) > field.r) {
    if (z < -48) push(0, field.z, field.r, true)
    else push(0, 0, WORLD_R, true)
  }
  push(0, 0, 0.8)
  push(MILL.x, MILL.z, 4.6)
  return [x, z]
}

export const PLAZA_R = 6.5
export const U0 = 11, U1 = 50          // where a garden starts and ends, measured out from the signpost
export const PATH_HALF = 1.15
export const WORLD_R = 56              // how far a visitor can walk

export const dirOf = (deg) => { const a = (deg * Math.PI) / 180; return [Math.sin(a), -Math.cos(a)] }
export const bendAt = (g, u) => g.bend * Math.sin(Math.max(0, u - U0) * 0.11)
export const halfWidth = (u) => Math.min(u * 0.53 - 0.6, 14)

/** garden coordinates (u = out from the signpost, v = across) -> world [x, z] */
export function toWorld(g, u, v) {
  const [dx, dz] = dirOf(g.angle), o = v + bendAt(g, u)
  return [dx * u - dz * o, dz * u + dx * o]
}
export function toLocal(g, x, z) {
  const [dx, dz] = dirOf(g.angle)
  const u = x * dx + z * dz
  return { u, v: -x * dz + z * dx - bendAt(g, u) }
}

export const ROW_GAP = 1.15, FIRST_ROW = PATH_HALF + 0.55
export function rowOffsets() {
  const out = []
  for (let v = FIRST_ROW; v < 13.8; v += ROW_GAP) out.push(v, -v)
  return out
}

/** which garden bed (if any) a world point is in */
export function bedAt(x, z) {
  for (let i = 0; i < GARDENS.length; i++) {
    const { u, v } = toLocal(GARDENS[i], x, z)
    if (u >= U0 && u <= U1 && Math.abs(v) <= halfWidth(u)) return { index: i, u, v, path: Math.abs(v) < PATH_HALF }
  }
  return null
}

/**
 * Plants every bed in long curved rows. step > 1 thins the planting for slower devices.
 * Each flower: { x, z, h, g (garden index), roll, flip, seed }
 */
export function plantGardens(step = 1) {
  const R = rng(2024), flowers = [], leaves = []
  GARDENS.forEach((g, gi) => {
    const tulip = g.kind === 'tulip'
    for (const row of rowOffsets()) {
      for (let line = -1; line <= 1; line += 2) {
        let u = U0 + 0.3 + R() * 0.3
        while (u < U1 - 0.05) {
          const ds = (u < 30 ? 0.27 : 0.4) * step
          if (Math.abs(row) < halfWidth(u) - 0.3) {
            const [x, z] = toWorld(g, u + (R() - 0.5) * 0.08, row + line * 0.17 + (R() - 0.5) * 0.12)
            flowers.push({ x, z, h: (tulip ? 0.5 : 0.56) * (0.82 + R() * 0.34), g: gi, roll: (R() - 0.5) * 0.24, flip: R() < 0.5 ? -1 : 1, seed: R() })
          }
          u += ds * (0.85 + R() * 0.3)
        }
      }
      for (let u = U0 + 0.2; u < U1; u += (u < 30 ? 0.55 : 0.9) * step) {
        if (Math.abs(row) >= halfWidth(u) - 0.3) continue
        const [x, z] = toWorld(g, u, row + (R() - 0.5) * 0.25)
        leaves.push({ x, z, h: 0.24 + R() * 0.14, g: gi, roll: (R() - 0.5) * 0.5, flip: R() < 0.5 ? -1 : 1, seed: R() })
      }
    }
  })
  return { flowers, leaves }
}

/** fast "which flower is under this ray" lookup */
export function flowerGrid(flowers, cell = 1) {
  const map = new Map()
  for (const f of flowers) {
    const k = `${Math.floor(f.x / cell)},${Math.floor(f.z / cell)}`
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(f)
  }
  /** origin/dir as {x,y,z}; returns the first flower the ray passes through, or null */
  return function pick(o, d, far = 40, radius = 0.2) {
    for (let t = 0.3; t < far; t += 0.2) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t
      if (y < -0.3) break
      if (y > 1) continue
      const tol = radius + t * 0.004
      let best = null, bd = tol
      const cx = Math.floor(x / cell), cz = Math.floor(z / cell)
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        for (const f of map.get(`${cx + i},${cz + j}`) || []) {
          const dist = Math.hypot(f.x - x, f.h * 0.72 - y, f.z - z)
          if (dist < bd) { bd = dist; best = f }
        }
      }
      if (best) return best
    }
    return null
  }
}

/** standing places: the signpost and the entrance of each garden */
export const HOME_VIEW = { x: 0, z: 5.6, yaw: 0, pitch: 0.04 }
export function gardenView(g) {
  const u = U0 + 0.4   // just inside the gate
  const [x, z] = toWorld(g, u, 0), [tx, tz] = toWorld(g, u + 9, 0)
  return { x, z, yaw: Math.atan2(tx - x, -(tz - z)), pitch: -0.2 }
}
export const SIGN_DISTANCE = Math.round(U0)
