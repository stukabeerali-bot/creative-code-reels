// Procedural planting for the wildflower valley and five dedicated flower districts.
import { SPECIES, SPECIES_KEYS } from './geometry'
import { GARDEN_DISTRICTS } from '../garden/districts'
import { rng, fbm, noise2, heightAt, distToPath, PATH, DETAIL_BAND, NEAR } from '../world/terrain'
import * as THREE from 'three'

const PHOTO_SPECIES = new Set(['poppy', 'cosmos'])
const DEDICATED_SPECIES = new Set(['redRose', 'blackRose', 'pinkRose', 'whiteTulip', 'pinkTulip'])

const HEAD_H = {
  poppy: 0.95, rose: 0.85, redRose: 0.85, blackRose: 0.85, pinkRose: 0.85,
  lavender: 1.0, daisy: 0.62, cosmos: 1.1, cornflower: 0.78,
  tulip: 0.8, whiteTulip: 0.8, pinkTulip: 0.8, marigold: 0.58,
  meadow: 0.4, sunflower: 1.45, iris: 0.95,
}
export const headHeight = (key) => HEAD_H[key] ?? HEAD_H.meadow

function insideDedicatedGarden(x, z) {
  return GARDEN_DISTRICTS.some((district) =>
    Math.abs(x - district.x) < district.width * 0.5 + 1.1 &&
    Math.abs(z - district.z) < district.depth * 0.5 + 1.1
  )
}

function addDedicatedGardens(out, heads, density, random) {
  // Each bed is planted with only its named variety. Slight row jitter keeps the
  // layout lush and intentional without looking like a rigid grid.
  const spacing = 0.62 / Math.sqrt(Math.max(0.6, density * 1.6))
  for (const district of GARDEN_DISTRICTS) {
    const species = SPECIES[district.key]
    if (!species) continue
    const xStart = district.x - district.width * 0.5 + 0.55
    const xEnd = district.x + district.width * 0.5 - 0.55
    const zStart = district.z - district.depth * 0.5 + 0.55
    const zEnd = district.z + district.depth * 0.5 - 0.55
    let row = 0
    for (let z = zStart; z <= zEnd; z += spacing) {
      const rowOffset = row % 2 ? spacing * 0.46 : 0
      for (let x = xStart + rowOffset; x <= xEnd; x += spacing) {
        const px = x + (random() - 0.5) * spacing * 0.3
        const pz = z + (random() - 0.5) * spacing * 0.3
        const scale = species.scale[0] + random() * (species.scale[1] - species.scale[0])
        const y = heightAt(px, pz)
        const tint = new THREE.Color(species.tints[Math.floor(random() * species.tints.length)])
          .multiplyScalar(0.94 + random() * 0.12)
        out[district.key].push({
          x: px, y, z: pz,
          rot: random() * Math.PI * 2,
          s: scale * (0.96 + random() * 0.12),
          tilt: (random() - 0.5) * 0.09,
          tint,
        })
        heads.push({
          x: px,
          y: y + headHeight(district.key) * scale,
          z: pz,
          type: district.key,
          s: scale,
        })
      }
      row++
    }
  }
}

export function layoutFlowers(density = 1) {
  const R = rng(7)
  const out = Object.fromEntries(SPECIES_KEYS.map((key) => [key, []]))
  const heads = []
  const step = 0.36 / Math.sqrt(density)
  const offsets = SPECIES_KEYS.map((_, index) => [index * 37.1, index * 91.7])
  const pathXs = PATH.getSpacedPoints(60).map((point) => point.x)
  const x0 = Math.min(...pathXs) - DETAIL_BAND - 1
  const x1 = Math.max(...pathXs) + DETAIL_BAND + 1

  // General mixed meadow around the central walking trail. Dedicated flowers are
  // excluded here so that each named garden remains a single-variety destination.
  for (let z = NEAR.z0; z < NEAR.z1; z += step) {
    for (let x = x0; x < x1; x += step) {
      const px = x + (R() - 0.5) * step * 1.3
      const pz = z + (R() - 0.5) * step * 1.3
      if (insideDedicatedGarden(px, pz)) continue

      const pathDistance = distToPath(px, pz)
      if (pathDistance > DETAIL_BAND || pathDistance < 0.22) continue
      const densityField = (0.72 + 0.28 * THREE.MathUtils.smoothstep(fbm(px * 0.08 + 3, pz * 0.08), 0.3, 0.6))
        * (pathDistance < 0.6 ? 0.6 : pathDistance < 1.2 ? 0.75 : 1)
      if (R() > densityField) continue

      let best = 'meadow'
      let bestWeight = -1
      SPECIES_KEYS.forEach((key, index) => {
        if (PHOTO_SPECIES.has(key) || DEDICATED_SPECIES.has(key)) return
        const noise = noise2(px * 0.13 + offsets[index][0], pz * 0.13 + offsets[index][1])
        const weight = SPECIES[key].weight * Math.pow(noise, 3) * (0.7 + R() * 0.6)
        if (weight > bestWeight) {
          bestWeight = weight
          best = key
        }
      })

      if ((best === 'sunflower' || best === 'cosmos') && pathDistance < 2.2) best = 'meadow'
      if (pathDistance < 0.6 && best !== 'meadow' && best !== 'daisy') continue

      const species = SPECIES[best]
      const scale = species.scale[0] + R() * (species.scale[1] - species.scale[0])
      const y = heightAt(px, pz)
      const tint = new THREE.Color(species.tints[Math.floor(R() * species.tints.length)])
        .multiplyScalar(0.9 + R() * 0.18)
      out[best].push({ x: px, y, z: pz, rot: R() * Math.PI * 2, s: scale, tilt: (R() - 0.5) * 0.2, tint })
      heads.push({ x: px, y: y + headHeight(best) * scale, z: pz, type: best, s: scale })
    }
  }

  addDedicatedGardens(out, heads, density, R)
  return { bySpecies: out, heads }
}
