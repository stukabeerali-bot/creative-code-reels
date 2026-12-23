// After dark a star falls across the sky every few seconds. Tap one to read a wish.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { live, useGarden } from '../store'
import { tod } from '../night/tod'

const TAIL = 40, FAR = 90

export default function ShootingStars() {
  const { geo, points } = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    const k = new Float32Array(TAIL).map((_, i) => i / TAIL)
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TAIL * 3), 3))
    geo.setAttribute('aK', new THREE.BufferAttribute(k, 1))
    const points = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uAlpha: { value: 0 }, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: `attribute float aK; uniform float uPx; varying float vK;
        void main(){ vK = aK; gl_PointSize = mix(11.0, 1.5, aK) * uPx; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uAlpha; varying float vK;
        void main(){ float d = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)); float a = d * (1.0 - vK) * uAlpha;
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.75) * a * 2.6, 1.0); }`,
    }))
    points.frustumCulled = false
    return { geo, points }
  }, [])
  const s = useRef({ wait: 1.5, t: 0, dur: 3.4, on: false, from: new THREE.Vector3(), to: new THREE.Vector3(), head: new THREE.Vector3(), side: 1, count: 0, told: false })
  const tmp = useMemo(() => ({ d: new THREE.Vector3(), p: new THREE.Vector3() }), [])

  useEffect(() => {
    live.starHit = (ray) => {
      const a = s.current
      if (!a.on) return false
      for (let k = 0; k <= 1; k += 0.1) {
        tmp.p.copy(a.head).lerp(a.from, k * Math.min(0.25, a.t / a.dur)).sub(ray.origin).normalize()
        if (tmp.p.angleTo(ray.direction) < 0.1) { a.on = false; a.wait = 4; return true }
      }
      return false
    }
    return () => { live.starHit = null }
  }, [tmp])

  useFrame(({ camera, size }, dtRaw) => {
    const a = s.current, dt = Math.min(dtRaw, 0.1)
    const { mode, letter } = useGarden.getState()
    const night = tod.uNight.value > 0.8 && mode === 'walk'
    if (!night) a.on = false
    if (night && !a.on && !letter) {
      a.wait -= dt
      if (a.wait <= 0) {
        // start high on one side of the view and fall towards the other
        camera.getWorldDirection(tmp.d)
        const yaw = Math.atan2(tmp.d.x, -tmp.d.z), pitch = Math.asin(tmp.d.y)
        const halfV = (camera.fov * Math.PI) / 360, halfH = Math.atan(Math.tan(halfV) * (size.width / size.height))
        a.side = -a.side
        const at = (az, el, out) => out.set(Math.sin(yaw + az) * Math.cos(el), Math.sin(el), -Math.cos(yaw + az) * Math.cos(el)).multiplyScalar(FAR).add(camera.position)
        at(-a.side * halfH * 0.75, Math.max(0.2, pitch + halfV * (0.45 + Math.random() * 0.15)), a.from)
        at(a.side * halfH * 0.55, Math.max(0.14, pitch + halfV * 0.22), a.to)
        a.on = true; a.t = 0; a.wait = 2.5 + Math.random() * 3
        if (!a.told) { a.told = true; useGarden.getState().announce('Shooting stars', 'Tap one to read a wish') }
      }
    }
    points.visible = a.on
    live.star = a.on ? a.head : null
    if (!a.on) return
    a.t += dt
    const k = a.t / a.dur
    if (k >= 1) { a.on = false; return }
    a.head.lerpVectors(a.from, a.to, k)
    const pos = geo.attributes.position
    for (let i = 0; i < TAIL; i++) {
      tmp.p.lerpVectors(a.from, a.to, Math.max(0, k - (i / TAIL) * 0.22))
      pos.setXYZ(i, tmp.p.x, tmp.p.y, tmp.p.z)
    }
    pos.needsUpdate = true
    points.material.uniforms.uAlpha.value = Math.min(1, k * 8) * Math.min(1, (1 - k) * 5)
  })
  return <primitive object={points} />
}
