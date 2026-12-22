import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { SPECIES } from '../src/flowers/geometry.js'
import { layoutFlowers } from '../src/flowers/layout.js'
import {
  GARDEN_DISTRICTS,
  districtCameraTarget,
  districtDistance,
  isInsideFlowerDistrict,
  fieldRowCount,
} from '../src/garden/districts.js'

test('exactly six separately named flower fields are configured', () => {
  assert.equal(GARDEN_DISTRICTS.length, 6)
  assert.deepEqual(
    GARDEN_DISTRICTS.map((field) => field.key).sort(),
    ['blackRose', 'pinkRose', 'pinkTulip', 'redRose', 'whiteRose', 'whiteTulip'].sort(),
  )
  for (const field of GARDEN_DISTRICTS) {
    assert.ok(SPECIES[field.key], `Missing flower species for ${field.key}`)
    assert.ok(field.width >= 36)
    assert.ok(field.depth >= 54)
    assert.ok(field.rows >= 40)
    assert.ok(field.plantSpacing > 0.3)
  }
})

test('the shared field row-count helper is imported wherever it is used', async () => {
  const [layout, beds, districts] = await Promise.all([
    readFile(new URL('../src/flowers/layout.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/garden/GardenDistricts.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/garden/districts.js', import.meta.url), 'utf8'),
  ])
  assert.match(districts, /export function fieldRowCount\(/)
  assert.match(layout, /import \{[^}]*fieldRowCount[^}]*\} from '\.\.\/garden\/districts\.js'/)
  assert.match(beds, /import \{[^}]*fieldRowCount[^}]*\} from '\.\/districts'/)
  assert.match(layout, /fieldRowCount\(district, density\)/)
  assert.match(beds, /fieldRowCount\(district, density\)/)
})

test('flower instances and soil furrows use the same row count at each device quality', () => {
  for (const density of [0.42, 0.68, 1]) {
    for (const field of GARDEN_DISTRICTS) {
      const expected = Math.max(24, Math.round(field.rows * (0.65 + density * 0.35)))
      assert.equal(fieldRowCount(field, density), expected)
    }
  }
})

test('flower parcels do not overlap and are kept out of the central lane', () => {
  for (let i = 0; i < GARDEN_DISTRICTS.length; i++) {
    const a = GARDEN_DISTRICTS[i]
    assert.ok(isInsideFlowerDistrict(a.x, a.z))
    for (let j = i + 1; j < GARDEN_DISTRICTS.length; j++) {
      const b = GARDEN_DISTRICTS[j]
      const separated =
        Math.abs(a.x - b.x) >= (a.width + b.width) * 0.5 ||
        Math.abs(a.z - b.z) >= (a.depth + b.depth) * 0.5
      assert.ok(separated, `${a.key} overlaps ${b.key}`)
    }
  }
  assert.equal(isInsideFlowerDistrict(0, 14), false)
})

test('each field contains hundreds of its own individual plants and no mixed 3D species', () => {
  const { bySpecies, heads } = layoutFlowers(0.85)
  for (const field of GARDEN_DISTRICTS) {
    const plants = bySpecies[field.key]
    assert.ok(plants.length > 500, `${field.key} contains only ${plants.length} plants`)
    const inParcel = heads.filter((head) =>
      Math.abs(head.x - field.x) < field.width * 0.5 - 0.5 &&
      Math.abs(head.z - field.z) < field.depth * 0.5 - 0.5
    )
    assert.ok(inParcel.length > 500, `${field.key} has too few visible flower heads`)
    assert.ok(
      inParcel.every((head) => head.type === field.key),
      `${field.key} contains a different 3D flower species`,
    )
  }
})

test('low quality retains hundreds of flowers per field while rendering fewer instances', () => {
  const high = layoutFlowers(0.85)
  const low = layoutFlowers(0.42)
  for (const field of GARDEN_DISTRICTS) {
    assert.ok(low.bySpecies[field.key].length > 500, `Low quality left too few flowers in ${field.key}`)
    assert.ok(
      low.bySpecies[field.key].length < high.bySpecies[field.key].length,
      `Low quality did not reduce flower instances in ${field.key}`,
    )
  }
})

test('all signpost destinations have a positive walking distance and a camera position inside their field', () => {
  for (const field of GARDEN_DISTRICTS) {
    assert.ok(districtDistance(field) > 0)
    const target = districtCameraTarget(field)
    assert.ok(Math.abs(target.x - field.x) < field.width * 0.5)
    assert.ok(Math.abs(target.z - field.z) < field.depth * 0.5)
    assert.ok(Number.isFinite(target.yaw))
    assert.equal(target.gardenKey, field.key)
  }
})

test('the signboards are clickable and trigger a camera teleport', async () => {
  const [signs, camera, store, districts] = await Promise.all([
    readFile(new URL('../src/garden/GardenDistricts.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/camera/CameraDirector.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/store.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/garden/districts.js', import.meta.url), 'utf8'),
  ])
  assert.match(signs, /userData=\{\{ gardenKey: district\.key \}\}/)
  assert.match(camera, /intersectObjects\(\[\.\.\.signboardTargets\], true\)/)
  assert.doesNotMatch(camera, /scene\.traverse|scene\.updateMatrixWorld/)
  assert.match(signs, /signboardTargets\.add\(group\)/)
  assert.match(signs, /CLICK TO VISIT/)
  assert.match(camera, /districtCameraTarget\(district\)/)
  assert.match(camera, /selectedRabbit: null/)
  assert.match(districts, /z: district\.z \+ district\.depth \* 0\.5 - 4\.5/)
  assert.match(camera, /START_AT_SIGNPOST/)
  assert.match(camera, /START_POSE/)
  assert.match(camera, /selectedGarden: null/)
  assert.match(camera, /teleportTarget/)
  assert.match(camera, /performance\.now\(\) - motion\.startedAt/)
  assert.match(camera, /motionElapsed \/ 1\.6/)
  assert.match(store, /teleportTarget: null/)
})

test('rabbits can be selected, petted and fed a visible carrot', async () => {
  const [rabbits, overlay] = await Promise.all([
    readFile(new URL('../src/creatures/Rabbits.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/ui/Overlay.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(rabbits, /selectedRabbit === seed/)
  assert.match(rabbits, /rabbitAction === 'pet'/)
  assert.match(rabbits, /rabbitAction === 'feed'/)
  assert.match(rabbits, /st\.feedTimer = 1\.9/)
  assert.match(rabbits, /ref\('carrot'\)/)
  assert.match(rabbits, /o\.carrot\.visible = st\.feedTimer > 0/)
  assert.match(rabbits, /selectedRabbit: seed, rabbitAction: null, focus: null/)
  assert.match(overlay, /onClick=\{\(\) => rabbitAction\('pet'\)\}/)
  assert.match(overlay, /onClick=\{\(\) => rabbitAction\('feed'\)\}/)
})

test('off-screen flower fields use computed bounds for WebGL frustum culling', async () => {
  const flowers = await readFile(new URL('../src/flowers/Flowers.jsx', import.meta.url), 'utf8')
  assert.match(flowers, /mesh\.computeBoundingBox\(\)/)
  assert.match(flowers, /mesh\.computeBoundingSphere\(\)/)
  assert.match(flowers, /mesh\.boundingSphere\.radius \+= 2\.5/)
  assert.match(flowers, /mesh\.frustumCulled = list\.length > 0/)
})

test('background flower systems explicitly exclude the six dedicated parcels', async () => {
  const [landscape, photos] = await Promise.all([
    readFile(new URL('../src/world/Landscape.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/garden/PhotoFlowers.jsx', import.meta.url), 'utf8'),
  ])
  assert.ok((landscape.match(/isInsideFlowerDistrict\(/g) || []).length >= 3)
  assert.ok((photos.match(/isInsideFlowerDistrict\(/g) || []).length >= 2)
})


test('planting rows and soil furrows share the same sweeping curve', async () => {
  const [layout, beds, districts] = await Promise.all([
    readFile(new URL('../src/flowers/layout.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/garden/GardenDistricts.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/garden/districts.js', import.meta.url), 'utf8'),
  ])
  assert.match(layout, /curvedRowOffset\(u, row, district\.rowAmplitude\)/)
  assert.match(beds, /curvedRowOffset\(u, boundary/)
  assert.match(districts, /function curvedRowOffset/)
  assert.match(beds, /const SIGNBOARD_LEVELS = \[6\.1, 5\.2, 4\.3, 3\.4, 2\.5, 1\.6\]/)
  assert.match(beds, /const levels = SIGNBOARD_LEVELS/)
})

test('Dutch countryside backdrop is mounted in the normal garden scene', async () => {
  const [world, backdrop] = await Promise.all([
    readFile(new URL('../src/World.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/world/DutchBackdrop.jsx', import.meta.url), 'utf8'),
  ])
  assert.match(world, /import DutchBackdrop from '\.\/world\/DutchBackdrop'/)
  assert.match(world, /<DutchBackdrop \/>/)
  assert.match(backdrop, /function Windmill/)
  assert.match(backdrop, /function DutchHouse/)
  assert.match(backdrop, /function DistantTreeLine/)
})
