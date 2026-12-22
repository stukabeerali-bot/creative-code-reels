// The 20 second cinematic loop: where the camera is and what time of day it is, at any moment.
import * as THREE from 'three'
import { GARDENS, toWorld } from '../world/layout.js'

export const DUR = 20
export const reel = { t: 0 }
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** 0 day, 1 sunset, 2 night, and dawn again so the loop has no jump */
export const reelTime = (t) => (sm(5, 8, t) + sm(9.5, 12.5, t)) * (1 - sm(17.8, 19.9, t))

const garden = (id, u, y) => { const [x, z] = toWorld(GARDENS.find((g) => g.id === id), u, 0); return [x, y, z] }
// [time, camera, look at]
export const KEYS = [
  [0, [0, 27, 46], [0, 0, -6]],
  [2.6, [7, 9, 21], [0, 1, -3]],
  [4.8, [0.6, 2.8, 9.5], [0, 2, 0]],
  [6.1, [-3.6, 5, 0.5], garden('red-rose', 16, 0.8)],
  [7.5, garden('red-rose', 13, 3), garden('red-rose', 25, 0.2)],
  [9.5, garden('red-rose', 21, 1.6), garden('red-rose', 34, 0.3)],
  [11.6, [-1, 8, -24], garden('white-tulip', 27, 0.3)],
  [13.6, garden('white-tulip', 14.5, 2.1), garden('white-tulip', 28, 1.3)],
  [16.8, garden('white-tulip', 19, 1.9), garden('white-tulip', 33, 2.7)],
  [18.6, [9, 15, 8], [0, 0, -14]],
]

const n = KEYS.length
const key = (i) => { const k = KEYS[((i % n) + n) % n]; return { t: k[0] + Math.floor(i / n) * DUR, p: k[1], l: k[2] } }
/** smooth periodic Catmull-Rom through the keys, by time */
export function reelPose(time, pos = new THREE.Vector3(), look = new THREE.Vector3()) {
  const t = ((time % DUR) + DUR) % DUR
  let i = 0
  while (i < n - 1 && KEYS[i + 1][0] <= t) i++
  const a = key(i - 1), b = key(i), c = key(i + 1), d = key(i + 2)
  const h = c.t - b.t, u = (t - b.t) / h, u2 = u * u, u3 = u2 * u
  const blend = (f) => {
    const m1 = ((c[f[0]][f[1]] - a[f[0]][f[1]]) / (c.t - a.t)) * h, m2 = ((d[f[0]][f[1]] - b[f[0]][f[1]]) / (d.t - b.t)) * h
    return (2 * u3 - 3 * u2 + 1) * b[f[0]][f[1]] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[f[0]][f[1]] + (u3 - u2) * m2
  }
  pos.set(blend(['p', 0]), Math.max(1.3, blend(['p', 1])), blend(['p', 2]))
  look.set(blend(['l', 0]), blend(['l', 1]), blend(['l', 2]))
  return pos
}
