import { useMemo } from 'react'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { windUniforms } from '../shaders/wind'
import { tod } from './tod'

/** fireflies over the gardens: they wake after sunset, drift and blink */
export default function Fireflies({ count = 1500 }) {
  const pts = useMemo(() => {
    const R = rng(77), p = new Float32Array(count * 3), s = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const r = 2 + Math.pow(R(), 1.3) * 45, a = R() * Math.PI * 2
      p.set([Math.cos(a) * r, 0.3 + Math.pow(R(), 1.5) * 2.4, Math.sin(a) * r], i * 3)
      s.set([R(), R(), R(), R()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aS', new THREE.BufferAttribute(s, 4))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: windUniforms.uTime, uNight: tod.uNight, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: /* glsl */ `uniform float uTime, uNight, uPx; attribute vec4 aS; varying float vA;
        void main(){
          float t = uTime;
          vec3 p = position + vec3(sin(t * (0.3 + aS.x * 0.4) + aS.y * 40.0) * 0.6, sin(t * (0.5 + aS.z * 0.5) + aS.x * 20.0) * 0.25, cos(t * (0.35 + aS.y * 0.3) + aS.z * 30.0) * 0.6);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float blink = pow(max(0.0, sin(t * (1.2 + aS.w * 1.6) + aS.x * 60.0)), 3.0);
          float wake = smoothstep(0.3 + aS.y * 0.4, 0.55 + aS.y * 0.4, uNight);
          vA = wake * (0.15 + 0.85 * blink) * smoothstep(0.8, 2.5, -mv.z);
          gl_PointSize = min((2.0 + aS.z * 2.5) * uPx * 20.0 / -mv.z, 14.0 * uPx);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float core = smoothstep(0.5, 0.0, d); core *= core;
          gl_FragColor = vec4(vec3(1.0, 0.86, 0.38) * core * vA * 14.0, 1.0); }`,
    })
    const o = new THREE.Points(g, m)
    o.frustumCulled = false
    return o
  }, [count])
  return <primitive object={pts} />
}
