// After dark the fireflies gather and write the message in the sky above the signpost.
// It stays there: walking or looking around does not drag it along. (The reel keeps it in front of its camera.)
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import '@fontsource/great-vibes/400.css'
import { rng } from '../world/terrain'
import { tod, sm } from './tod'
import { useGarden } from '../store'
import { MESSAGE, REEL } from '../config'
import { reel } from '../reel/path'

const HEART_PTS = 70
const HOME = new THREE.Vector3(0, 4.5, -3)   // where the words hang, behind the signpost
const HOME_SCALE = 1.9

export default function FireflyWords({ text = MESSAGE }) {
  const { geo, points } = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const points = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uProgress: { value: 0 }, uTime: { value: 0 }, uAlpha: { value: 0 }, uScale: { value: 1 }, uDot: { value: 1 }, uPx: { value: Math.min(window.devicePixelRatio, 2) },
        uAnchor: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector3(1, 0, 0) }, uU: { value: new THREE.Vector3(0, 1, 0) },
      },
      vertexShader: /* glsl */ `
        uniform float uProgress, uTime, uAlpha, uScale, uPx, uDot; uniform vec3 uAnchor, uR, uU;
        attribute vec3 aFrom; attribute vec4 aTo;   // aTo: x, y, heart?, delay
        varying float vA, vHeart;
        void main(){
          float s = fract(position.x * 13.7), g = smoothstep(0.0, 1.0, (uProgress - aTo.w) / 1.6);
          vec3 wander = vec3(sin(uTime * 0.6 + s * 40.0), sin(uTime * 0.8 + s * 20.0) * 0.5, 0.0) * 0.25;
          vec3 from = uAnchor + uR * aFrom.x + uU * aFrom.y + wander;
          vec3 to = uAnchor + (uR * aTo.x + uU * aTo.y) * uScale + wander * 0.03;
          vec3 curl = (uR * cos(s * 6.28 + g * 4.0) + uU * sin(s * 6.28 + g * 4.0)) * sin(g * 3.1416) * 0.5;
          vec4 mv = viewMatrix * vec4(mix(from, to, g) + curl, 1.0);
          vHeart = aTo.z;
          vA = uAlpha * (0.45 + 0.55 * g) * (0.82 + 0.18 * sin(uTime * 4.0 + s * 30.0));
          gl_PointSize = (2.6 + s * 1.2) * uPx * uDot;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `varying float vA, vHeart;
        void main(){
          float d = length(gl_PointCoord - 0.5), core = smoothstep(0.5, 0.0, d); core *= core;
          gl_FragColor = vec4(mix(vec3(1.0, 0.82, 0.45), vec3(1.0, 0.45, 0.62), vHeart) * core * vA * 1.9, 1.0);
        }`,
    }))
    points.frustumCulled = false
    points.renderOrder = 20
    return { geo, points }
  }, [])
  const width = useRef(3.4)

  useEffect(() => {
    let dead = false
    const build = () => {
      if (dead) return
      const cv = document.createElement('canvas'); cv.width = 1400; cv.height = 420
      const cx = cv.getContext('2d', { willReadFrequently: true })
      cx.font = '210px "Great Vibes", cursive'; cx.textAlign = 'center'; cx.fillStyle = '#fff'
      const measured = cx.measureText(text).width
      if (measured > 1340) cx.font = `${(210 * 1340) / measured}px "Great Vibes", cursive`
      const w = cx.measureText(text).width, scale = 3.4 / w
      cx.fillText(text, 700, 260)
      const img = cx.getImageData(0, 0, cv.width, cv.height).data
      const R = rng(2024), items = []
      for (let y = 0; y < cv.height; y += 4) for (let x = 0; x < cv.width; x += 4)
        if (img[(y * cv.width + x) * 4 + 3] > 130) items.push([(x + R() * 2 - 701) * scale, -(y + R() * 2 - 210) * scale, 0, 0.2 + ((x - 700 + w / 2) / w) * 2 + R() * 0.3])
      for (const [hx0, hy0, size, delay] of [[-1.55, 0.6, 0.2, 0], [1.6, 0.55, 0.24, 0.5], [0.05, -0.72, 0.17, 2.4]])
        for (let i = 0; i < HEART_PTS; i++) {
          const a = (i / HEART_PTS) * Math.PI * 2
          items.push([hx0 + (size * 16 * Math.sin(a) ** 3) / 17, hy0 + (size * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))) / 17, 1, delay + R() * 0.5])
        }
      const pos = new Float32Array(items.length * 3), from = new Float32Array(items.length * 3), to = new Float32Array(items.length * 4)
      items.forEach((it, i) => {
        pos[i * 3] = R()
        from.set([(R() - 0.5) * 8, -1.5 - R() * 2.5, 0], i * 3)
        to.set(it, i * 4)
      })
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('aFrom', new THREE.BufferAttribute(from, 3))
      geo.setAttribute('aTo', new THREE.BufferAttribute(to, 4))
      window.__heartsReady = true
    }
    document.fonts.load('210px "Great Vibes"').then(build, build)
    return () => { dead = true }
  }, [geo, text])

  const tmp = useMemo(() => ({ fwd: new THREE.Vector3() }), [])
  useFrame(({ camera, size }, dt) => {
    const u = points.material.uniforms
    const mode = useGarden.getState().mode
    const night = tod.uNight.value
    if (REEL) {
      u.uProgress.value = Math.max(0, reel.t - 12.2)
      u.uAlpha.value = sm(12.2, 13, reel.t) * (1 - sm(17.6, 18.6, reel.t))
      u.uTime.value = reel.t
    } else {
      u.uTime.value += dt
      u.uProgress.value = night > 0.7 ? u.uProgress.value + Math.min(dt, 0.1) : 0
      u.uAlpha.value = sm(0.7, 0.95, night) * (mode === 'aerial' ? 0 : 1)
    }
    points.visible = u.uAlpha.value > 0.01
    if (!points.visible) return
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360)
    let dist
    if (REEL) {
      dist = 6
      camera.getWorldDirection(tmp.fwd)
      u.uR.value.setFromMatrixColumn(camera.matrixWorld, 0)
      u.uU.value.setFromMatrixColumn(camera.matrixWorld, 1)
      u.uScale.value = Math.min(1, (tanHalf * dist * camera.aspect * 2 * 0.86) / width.current)
      u.uAnchor.value.copy(camera.position).addScaledVector(tmp.fwd, dist).addScaledVector(u.uU.value, tanHalf * dist * 0.52)
    } else {
      // fixed in place; it only turns upright to face whoever is reading, so it is never mirrored
      u.uAnchor.value.copy(HOME)
      const dx = HOME.x - camera.position.x, dz = HOME.z - camera.position.z, flat = Math.hypot(dx, dz)
      if (flat > 0.5) u.uR.value.set(-dz / flat, 0, dx / flat)
      u.uU.value.set(0, 1, 0)
      u.uScale.value = HOME_SCALE
      dist = Math.max(3, camera.position.distanceTo(HOME))
    }
    // dots are sized from the words' width on screen, so distant words don't pile into a blob
    u.uDot.value = THREE.MathUtils.clamp((u.uScale.value * width.current * size.height) / (tanHalf * dist * 2) / 440, 0.4, 1.1)
  })
  return <primitive object={points} />
}
