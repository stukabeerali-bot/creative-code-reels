import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GARDENS, plantGardens, bedAt, gardenView, flowerGrid, toWorld, PATH_HALF, U0, U1, plantField, clampWalk, inField, FIELD_VIEW, MILL, BLOOMS, GARDENS as SIX } from '../src/world/layout.js'
import { reelPose, reelTime, DUR } from '../src/reel/path.js'

const { flowers } = plantGardens(1)

test('there are six gardens with the six requested flowers', () => {
  assert.deepEqual(GARDENS.map((g) => g.name).sort(), ['Black Rose Garden', 'Pink Rose Garden', 'Pink Tulip Garden', 'Red Rose Garden', 'White Rose Garden', 'White Tulip Garden'])
  assert.equal(new Set(GARDENS.map((g) => g.cell)).size, 6)
})

test('every flower grows in its own bed only, never on a path', () => {
  for (const f of flowers) {
    const bed = bedAt(f.x, f.z)
    assert.ok(bed, 'flower outside every bed')
    assert.equal(bed.index, f.g, `a ${GARDENS[f.g].name} flower is in the ${GARDENS[bed.index].name}`)
    assert.ok(Math.abs(bed.v) > PATH_HALF, 'flower on the walking path')
    assert.ok(bed.u >= U0 && bed.u <= U1 + 0.1)
  }
  GARDENS.forEach((g, i) => assert.ok(flowers.filter((f) => f.g === i).length > 2000, g.name))
})

test('each arrival point is on its own garden path, facing into it', () => {
  GARDENS.forEach((g, i) => {
    const v = gardenView(g), bed = bedAt(v.x, v.z)
    assert.equal(bed?.index, i)
    assert.ok(bed.path)
    const ahead = bedAt(v.x + Math.sin(v.yaw) * 8, v.z - Math.cos(v.yaw) * 8)
    assert.equal(ahead?.index, i)
  })
})

test('a ray aimed at a flower finds it', () => {
  const pick = flowerGrid(flowers)
  const f = flowers[1234]
  const o = { x: f.x, y: 2, z: f.z + 1.5 }, d = { x: 0, y: f.h * 0.72 - 2, z: -1.5 }
  const len = Math.hypot(d.x, d.y, d.z)
  const hit = pick(o, { x: 0, y: d.y / len, z: d.z / len })
  assert.ok(hit && Math.hypot(hit.x - f.x, hit.z - f.z) < 0.5)
})

test('the reel loops without a jump and stays above the flowers', () => {
  const a = reelPose(0), b = reelPose(DUR - 0.001)
  assert.ok(a.distanceTo(b) < 0.1)
  assert.equal(reelTime(0), 0)
  assert.ok(reelTime(DUR - 0.001) < 0.01)
  assert.equal(Math.round(reelTime(14)), 2)
  for (let t = 0; t < DUR; t += 0.1) assert.ok(reelPose(t).y >= 1.3)
})

test('the reel camera never passes through the signpost or a garden gate', () => {
  const gates = GARDENS.map((g) => toWorld(g, U0 - 0.25, 0))
  for (let t = 0; t < DUR; t += 0.02) {
    const p = reelPose(t)
    assert.ok(p.y > 3.3 || Math.hypot(p.x, p.z) > 2.7, `signpost at ${t.toFixed(2)}s`)
    for (const [x, z] of gates) assert.ok(p.y > 2.9 || Math.hypot(p.x - x, p.z - z) > 2, `gate at ${t.toFixed(2)}s`)
  }
})

test('the windmill fields can be walked into, and their flowers stay outside the gardens', () => {
  const field = plantField(1)
  assert.ok(field.length > 4000)
  for (const f of field) {
    assert.ok(inField(f.x, f.z) && !bedAt(f.x, f.z))
    assert.ok(f.g >= SIX.length && BLOOMS[f.g])
    assert.deepEqual(clampWalk(f.x, f.z).map((n) => n.toFixed(2)), [f.x, f.z].map((n) => n.toFixed(2)))
  }
  assert.deepEqual(clampWalk(FIELD_VIEW.x, FIELD_VIEW.z), [FIELD_VIEW.x, FIELD_VIEW.z])
  for (let z = -9; z >= -79; z -= 0.5) assert.deepEqual(clampWalk(0, z), [0, z])   // the way there is open
  const [x, z] = clampWalk(MILL.x + 0.1, MILL.z + 1)
  assert.ok(Math.hypot(x - MILL.x, z - MILL.z) > 4.5, 'walked into the windmill')
})
