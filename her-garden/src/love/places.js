// Where the twelve reasons hide (one in every garden and windmill field), and where the roses
// spell their message. Plain JavaScript so `npm test` can check it.
import { GARDENS, FIELDS, U0, toWorld, fieldWorld } from '../world/layout.js'

export const REASON_PLACES = [
  ...GARDENS.map((g, i) => { const [x, z] = toWorld(g, U0 + 6, i % 2 ? 1.25 : -1.25); return { id: g.id, name: g.name, x, z } }),
  ...FIELDS.map((f, i) => { const [x, z] = fieldWorld(f, 63.5, i % 2 ? 1.5 : -1.5); return { id: f.id, name: f.name, x, z } }),
]
// a meadow beyond the south canal: too far to walk to, so it can only be read from the map
export const LOVE_BOX = { half: 36, z0: 122, z1: 170 }
export const inLoveBox = (x, z, margin = 0) => Math.abs(x) < LOVE_BOX.half + margin && z > LOVE_BOX.z0 - margin && z < LOVE_BOX.z1 + margin
