// A little burst of petals, hearts or sparkles where a flower or rabbit was tapped.
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { live } from '../store'

const N = 320, PER = 40

export default function Bursts() {
  const { pts, state } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(N * 3).fill(-100), col = new Float32Array(N * 3), a = new Float32Array(N), kind = new Float32Array(N)
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aA', new THREE.BufferAttribute(a, 1))
    g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: `uniform float uPx; attribute vec3 aCol; attribute float aA, aKind; varying vec3 vC; varying float vA, vK;
        void main(){ vec4 mv = viewMatrix * vec4(position, 1.0); vC = aCol; vA = aA; vK = aKind;
          gl_PointSize = min(uPx * (aKind > 0.5 ? 46.0 : 30.0) / -mv.z, 34.0 * uPx); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA, vK;
        void main(){
          vec2 q = gl_PointCoord * 2.0 - 1.0; q.y = -q.y;
          if (vK > 0.5) { q *= 1.25; float x = q.x, y = q.y + 0.1; float f = pow(x*x + y*y - 0.6, 3.0) - x*x*y*y*y; if (f > 0.0) discard; }
          else if (length(q * vec2(1.0, 1.6)) > 1.0) discard;
          gl_FragColor = vec4(vC, vA); }`,
    })
    const pts = new THREE.Points(g, m)
    pts.frustumCulled = false
    return { pts, state: { next: 0, vel: new Float32Array(N * 3), life: new Float32Array(N) } }
  }, [])

  useEffect(() => {
    live.burst = (p, colour, hearts) => {
      const { position, aCol, aKind } = pts.geometry.attributes, c = new THREE.Color(colour)
      for (let i = 0; i < PER; i++) {
        const k = state.next++ % N, a = Math.random() * Math.PI * 2, s = 0.25 + Math.random() * 0.8
        position.setXYZ(k, p.x, p.y, p.z)
        state.vel.set([Math.cos(a) * s * 0.7, 0.7 + Math.random() * 1.1, Math.sin(a) * s * 0.7], k * 3)
        const heart = hearts && i % 3 === 0
        const tint = heart ? new THREE.Color('#ff4f7e') : c
        aCol.setXYZ(k, tint.r, tint.g, tint.b)
        aKind.setX(k, heart ? 1 : 0)
        state.life[k] = 1.4 + Math.random() * 0.6
      }
      aCol.needsUpdate = aKind.needsUpdate = true
    }
    return () => { live.burst = null }
  }, [pts, state])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), { position, aA } = pts.geometry.attributes
    for (let k = 0; k < N; k++) {
      if (state.life[k] <= 0) continue
      state.life[k] -= dt
      state.vel[k * 3 + 1] -= 1.6 * dt
      position.setXYZ(k, position.getX(k) + state.vel[k * 3] * dt, Math.max(0.02, position.getY(k) + state.vel[k * 3 + 1] * dt), position.getZ(k) + state.vel[k * 3 + 2] * dt)
      aA.setX(k, Math.max(0, Math.min(1, state.life[k])))
    }
    position.needsUpdate = aA.needsUpdate = true
  })
  return <primitive object={pts} />
}
