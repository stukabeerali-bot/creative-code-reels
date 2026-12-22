import { Suspense } from 'react'
import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import { useRef } from 'react'
import { Terrain, Grass, SpriteFlowers, LeafSprites, SpriteScale, Sky, Clouds, SUN, FOG } from './world/Landscape'
import { Pollen, DriftingPetals, LightRays } from './world/Atmosphere'
import Flowers from './flowers/Flowers'
import PhotoFlowers from './garden/PhotoFlowers'
import GardenDistricts from './garden/GardenDistricts'
import DutchBackdrop from './world/DutchBackdrop'
import Butterflies from './creatures/Butterflies'
import Rabbits from './creatures/Rabbits'
import { windUniforms } from './shaders/wind'
import { live, useValley } from './store'
import { REEL, reel, tod } from './night/tod'
import { NightGrade } from './night/NightGrade'
import Fireflies from './night/Fireflies'
import FireflyMessage from './night/FireflyMessage'
import NightFlowers from './night/NightFlowers'
import FireflyHearts from './night/FireflyHearts'
import DayNightFlowers from './night/DayNightFlowers'
import RealGrass from './night/RealGrass'
import { ReelDriver, ReelCamera, updateOverlay } from './night/Reel'
import * as THREE from 'three'

const DAY_SUN = SUN.clone()
const SUNSET_SUN = new THREE.Vector3(-0.56, -0.05, -0.83).normalize()
const MOON_DIR = new THREE.Vector3(0.42, 0.3, -0.86).normalize()
const DAY_FOG = FOG.color.clone()
const SUNSET_FOG = new THREE.Color('#e0957f')
const NIGHT_FOG = new THREE.Color('#7a7f96')

const QUALITY = {
  low: { flowers: 0.42, grass: 1200, sprites: 3000, leaves: 1200, butterflies: 3, shadows: 512, nightFlowers: 80, fireflies: 160, pollen: 150, petals: 18 },
  medium: { flowers: 0.68, grass: 12000, sprites: 30000, leaves: 10000, butterflies: 9, shadows: 1024, nightFlowers: 260, fireflies: 700, pollen: 700, petals: 90 },
  high: { flowers: 1, grass: 40000, sprites: 90000, leaves: 36000, butterflies: 14, shadows: 1536, nightFlowers: 420, fireflies: 1100, pollen: 1100, petals: 120 },
}

function Clock() {
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    live.time = REEL ? 40 + reel.t : live.time + dt
    windUniforms.uTime.value = live.time
    if (REEL) {
      updateOverlay(reel.t)
      return
    }
    const mode = useValley.getState().atmosphereMode
    const targetDusk = mode === 'day' ? 0 : 1
    const targetNight = mode === 'night' ? 1 : 0
    tod.uDusk.value = THREE.MathUtils.damp(tod.uDusk.value, targetDusk, 2.4, dt)
    tod.uNight.value = THREE.MathUtils.damp(tod.uNight.value, targetNight, 2.0, dt)
    SUN.copy(DAY_SUN).lerp(SUNSET_SUN, tod.uDusk.value).lerp(MOON_DIR, tod.uNight.value).normalize()
    FOG.color.copy(DAY_FOG).lerp(SUNSET_FOG, tod.uDusk.value).lerp(NIGHT_FOG, tod.uNight.value)
    if (CAPTURE_MODE) window.__GARDEN_ATMOSPHERE_DEBUG__ = { mode, dusk: tod.uDusk.value, night: tod.uNight.value }
  }, -10)
  return null
}

const SUNSET_C = new THREE.Color('#ff7a4a'), MOON_C = new THREE.Color('#bcd0ff')

function AmbientLight() {
  const light = useRef()
  useFrame(() => {
    if (light.current) light.current.intensity = 1 - 0.3 * tod.uDusk.value - 0.58 * tod.uNight.value
  })
  return <hemisphereLight ref={light} args={['#dcecff', '#537b42', 1.0]} />
}

/** warm sun whose shadow frustum follows the camera (rabbits and butterflies cast soft shadows) */
function Sun({ mapSize }) {
  const light = useRef()
  useFrame(({ camera }) => {
    const l = light.current
    if (!l) return
    l.target.position.set(camera.position.x, camera.position.y - 1, camera.position.z - 6)
    l.position.copy(l.target.position).addScaledVector(SUN, 40)
    l.target.updateMatrixWorld()
    const n = tod.uNight.value, d = tod.uDusk.value
    l.intensity = 2.05 * (1 - 0.35 * d) * (1 - 0.78 * n)
    l.color.set('#fff0d9').lerp(SUNSET_C, d).lerp(MOON_C, n)
  })
  return (
    <directionalLight
      ref={light} intensity={2.05} color="#fff0d9" castShadow
      shadow-mapSize={[mapSize, mapSize]} shadow-bias={-0.0004} shadow-normalBias={0.02}
      shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={90}
    />
  )
}

const CAPTURE_MODE = new URLSearchParams(window.location.search).get('capture') === '1'
const FX = new URLSearchParams(window.location.search).get('fx') === '1' // Post-processing is opt-in; the default stays crisp and light.

export default function World({ quality = 'high' }) {
  const q = QUALITY[quality] || QUALITY.high
  const viewMode = useValley((state) => state.viewMode)
  const mapHeight = useValley((state) => state.mapHeight)
  const fogNear = viewMode === 'top' ? mapHeight * 0.7 : FOG.near
  const fogFar = viewMode === 'top' ? mapHeight * 5 : FOG.far
  return (
    <>
      <Clock />
      <SpriteScale />
      <fog attach="fog" args={[FOG.color, fogNear, fogFar]} />
      <AmbientLight />
      <Sun mapSize={q.shadows} />
      <Sky />
      <Clouds />
      <Terrain quality={quality} />
      {!REEL && <DutchBackdrop />}
      {!REEL && <GardenDistricts density={q.flowers} />}
      <Grass count={REEL ? Math.round(q.grass * 0.5) : q.grass} />
      {REEL && !location.search.includes('nog') && <RealGrass />}
      <LeafSprites count={q.leaves} />
      <SpriteFlowers count={q.sprites} />
      {/* hand-built 3D species are now a supporting cast; the photo library leads */}
      {!REEL && <Flowers density={q.flowers} />}
      <Suspense fallback={null}><PhotoFlowers quality={quality} /></Suspense>
      {!REEL && <Rabbits />}
      {!location.search.includes('nob') && <Butterflies count={q.butterflies} />}
      <Pollen count={q.pollen} />
      <DriftingPetals count={q.petals} />
      <LightRays />
      {REEL && <><ReelDriver /><ReelCamera /></>}
      {REEL && <DayNightFlowers />}
      <Suspense fallback={null}><NightFlowers count={q.nightFlowers} /></Suspense>
      <Fireflies count={q.fireflies} />
      {!REEL && <FireflyMessage />}
      {REEL && <FireflyHearts text="for you" />}
      {FX && <EffectComposer multisampling={4}>
        <NightGrade />
        <Bloom mipmapBlur luminanceThreshold={0.94} luminanceSmoothing={0.12} intensity={0.2} radius={0.32} />
        <Vignette eskil={false} offset={0.5} darkness={0.18} />
      </EffectComposer>}
    </>
  )
}
