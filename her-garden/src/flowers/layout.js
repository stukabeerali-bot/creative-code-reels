// Procedural planting for the wildflower valley and five Dutch-style flower fields.
import { SPECIES, SPECIES_KEYS } from './geometry.js'
import { GARDEN_DISTRICTS, isInsideFlowerDistrict } from '../garden/districts.js'
import { rng, fbm, noise2, heightAt, distToPath, PATH, DETAIL_BAND, NEAR } from '../world/terrain.js'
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

function addDedicatedGardens(out, heads, density, random) {
  // Individual plants form long, straight parallel crop rows. The same named
  // species is the only detailed flower planted inside each rectangular parcel.
  for (const district of GARDEN_DISTRICTS) {
    const species = SPECIES[district.key]
    if (!species) continue

    const sideMargin = 1.25
    const endMargin = 1.6
    const rowCount = district.rows
    const rowPitch = (district.width - sideMargin * 2) / rowCount
    const alongSpacing = district.plantSpacing / Math.sqrt(Math.max(0.72, density * 1.15))
    const zStart = district.z - district.depth * 0.5 + endMargin
    const zEnd = district.z + district.depth * 0.5 - endMargin

    for (let row = 0; row < rowCount; row++) {
      const rowX = district.x - district.width * 0.5 + sideMargin + rowPitch * (row + 0.5)
      const stagger = row % 2 ? alongSpacing * 0.5 : 0
      let plantIndex = 0
      for (let z = zStart + stagger; z <= zEnd; z += alongSpacing) {
        // Tiny jitter makes the beds feel planted by people rather than CAD-perfect,
        // while the long, uninterrupted rows remain obvious from the aerial view.
        const px = rowX + (random() - 0.5) * Math.min(0.22, rowPitch * 0.11)
        const pz = z + (random() - 0.5) * 0.18
        const baseScale = species.scale[0] + random() * (species.scale[1] - species.scale[0])
        const scale = baseScale * (0.96 + random() * 0.08)
        const y = heightAt(px, pz)
        const tint = new THREE.Color(species.tints[Math.floor(random() * species.tints.length)])
          .multiplyScalar(0.97 + random() * 0.06)

        out[district.key].push({
          x: px, y, z: pz,
          rot: (random() - 0.5) * 0.16,
          s: scale,
          tilt: (random() - 0.5) * 0.055,
          tint,
        })
        heads.push({
          x: px,
          y: y + headHeight(district.key) * scale,
          z: pz,
          type: district.key,
          s: scale,
        })
        plantIndex++
      }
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

  // Keep the original mixed meadow beside the main path, but do not allow
  // random species to leak into any of the five named flower parcels.
  for (let z = NEAR.z0; z < NEAR.z1; z += step) {
    for (let x = x0; x < x1; x += step) {
      const px = x + (R() - 0.5) * step * 1.3
      const pz = z + (R() - 0.5) * step * 1.3
      if (isInsideFlowerDistrict(px, pz, 1.3)) continue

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
