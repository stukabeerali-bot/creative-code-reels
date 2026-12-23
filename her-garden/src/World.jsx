import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { windUniforms } from './shaders/wind'
import { live, useGarden, TIMES } from './store'
import { REEL, QUALITY, params } from './config'
import { tod, setTod, SUN } from './night/tod'
import { NightGrade } from './night/NightGrade'
import Fireflies from './night/Fireflies'
import FireflyWords from './night/FireflyWords'
import Moonflowers from './night/Moonflowers'
import { Sky, Clouds } from './world/Sky'
import { Ground } from './world/Ground'
import Water from './world/Water'
import Hearts from './love/Hearts'
import LoveRoses from './love/LoveRoses'
import ShootingStars from './love/ShootingStars'
import Lanterns from './love/Lanterns'
import Grass from './world/Grass'
import Flowers from './world/Flowers'
import Countryside from './world/Countryside'
import Signpost from './world/Signpost'
import { Pollen, DriftingPetals, GardenPetals } from './world/Atmosphere'
import WaterLife from './world/WaterLife'
import Bench from './love/Bench'
import Rabbits from './creatures/Rabbits'
import Butterflies from './creatures/Butterflies'
import Bursts from './effects/Bursts'
import Controller from './camera/Controller'
import { ReelDriver, ReelCamera } from './reel/Reel'
import { reel } from './reel/path'
import { setNightMix } from './audio/ambience'

const SKY_DAY = new THREE.Color('#d8e8ff'), SKY_SET = new THREE.Color('#ffc9a0'), SKY_NIGHT = new THREE.Color('#aebdff')

/** advances time, eases day -> sunset -> night, and keeps the lights and fog in step */
function Clock() {
  const hemi = useRef(), sun = useRef()
  const scene = useThree((s) => s.scene)
  useFrame((_, dt) => {
    live.time = REEL ? 40 + reel.t : live.time + Math.min(dt, 0.05)
    windUniforms.uTime.value = live.time
    const { time, mode } = useGarden.getState()
    if (!REEL) {
      const want = TIMES.indexOf(time)
      const step = Math.min(dt, 0.25) * 0.55
      if (tod.value !== want) setTod(tod.value + THREE.MathUtils.clamp(want - tod.value, -step, step))
    }
    const d = tod.uDusk.value, n = tod.uNight.value
    hemi.current.color.copy(SKY_DAY).lerp(SKY_SET, d).lerp(SKY_NIGHT, n)
    sun.current.position.copy(SUN).multiplyScalar(60)
    sun.current.color.set('#fff2dc').lerp(SKY_SET, d).lerp(SKY_NIGHT, n)
    sun.current.intensity = 1.7 * (1 - 0.25 * n)
    const far = mode === 'aerial' || REEL
    tod.uFogRange.value.set(far ? 130 : 55, far ? 620 : 420)
    scene.fog.color.copy(tod.uFog.value)
    scene.fog.near = tod.uFogRange.value.x
    scene.fog.far = tod.uFogRange.value.y
    setNightMix(n)
  }, -10)
  return (
    <>
      <fog attach="fog" args={['#cfe2f2', 55, 420]} />
      <hemisphereLight ref={hemi} args={['#d8e8ff', '#5d7a3a', 1.5]} />
      <directionalLight ref={sun} intensity={1.7} />
    </>
  )
}

function Ready() {
  useEffect(() => { useGarden.setState({ ready: true }) }, [])
  return null
}

/** pollen and falling petals belong to the walking view, not the aerial map */
function Airborne() {
  const map = useGarden((s) => s.mode === 'aerial')
  return <group visible={!map}><Pollen count={900} /><DriftingPetals count={220} /><GardenPetals count={260} /></group>
}

export default function World() {
  const q = QUALITY
  return (
    <>
      <Clock />
      {REEL ? <><ReelDriver /><ReelCamera /></> : <Controller />}
      <Sky />
      <Clouds />
      <Ground size={q.ground} />
      <Water />
      <WaterLife />
      <Grass count={q.grass} />
      <Flowers step={q.step} msaa={q.msaa > 0} />
      <Countryside />
      <Signpost />
      {!REEL && <><Bench /><Hearts /><LoveRoses msaa={q.msaa > 0} /><ShootingStars /><Lanterns /></>}
      <Rabbits count={q.rabbits} />
      <Butterflies count={q.butterflies} />
      <Airborne />
      <Moonflowers />
      <Fireflies />
      <FireflyWords />
      <Bursts />
      <Ready />
      {params.get('fx') !== '0' && (
        <EffectComposer multisampling={q.msaa}>
          <NightGrade />
          <Bloom mipmapBlur luminanceThreshold={0.93} luminanceSmoothing={0.15} intensity={0.5} radius={0.6} />
          <Vignette eskil={false} offset={0.35} darkness={0.35} />
        </EffectComposer>
      )}
    </>
  )
}
