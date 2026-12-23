import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from './terrain'
import { windUniforms } from '../shaders/wind'
import { GARDENS, U0, U1, halfWidth, toWorld } from './layout'

const camU = { uCam: { value: new THREE.Vector3() } }

/** pollen and sunlit dust: a box of tiny motes that travels with the camera (wrapped in the shader) */
export function Pollen({ count = 1600 }) {
  const pts = useMemo(() => {
    const R = rng(8), p = new Float32Array(count * 3), s = new Float32Array(count)
    for (let i = 0; i < count; i++) { p.set([R() * 30, R() * 10, R() * 30], i * 3); s[i] = R() }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1))
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...camU, uTime: windUniforms.uTime, uPx: { value: Math.min(window.devicePixelRatio, 2) } },
      vertexShader: `uniform vec3 uCam; uniform float uTime, uPx; attribute float aSeed; varying float vA;
        void main(){
          vec3 p = position + vec3(uTime * (0.25 + aSeed * 0.3), sin(uTime * 0.4 + aSeed * 30.0) * 0.6, uTime * 0.1);
          p = mod(p - uCam + vec3(15.0, 1.0, 15.0), vec3(30.0, 10.0, 30.0)) + uCam - vec3(15.0, 1.0, 15.0);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_PointSize = (1.0 + aSeed * 2.2) * uPx * 6.0 / -mv.z * 4.0;
          vA = (0.35 + 0.65 * pow(max(0.5 + 0.5 * sin(uTime * (0.8 + aSeed) + aSeed * 50.0), 0.0), 2.0)) * smoothstep(30.0, 4.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * 0.55; gl_FragColor = vec4(vec3(1.0, 0.9, 0.55) * a, 1.0); }`,
    })
    const o = new THREE.Points(g, m)
    o.frustumCulled = false
    return o
  }, [count])
  useFrame(({ camera }) => camU.uCam.value.copy(camera.position))
  return <primitive object={pts} />
}

/** occasional petals drifting down through the air, tumbling */
export function DriftingPetals({ count = 160 }) {
  const mesh = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.09, 0.058, 2, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.4) // slight curl
    const R = rng(21), seeds = new Float32Array(count * 4), col = new Float32Array(count * 3)
    const pal = ['#ffd3e4', '#ffffff', '#f6a8c4', '#fff1c0'].map((h) => new THREE.Color(h))
    for (let i = 0; i < count; i++) {
      seeds.set([R() * 30, R() * 12, R() * 30, R()], i * 4)
      const c = pal[i % pal.length]
      col.set([c.r, c.g, c.b], i * 3)
    }
    const ig = new THREE.InstancedBufferGeometry().copy(g)
    ig.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4))
    ig.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3))
    ig.instanceCount = count
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...camU, uTime: windUniforms.uTime },
      vertexShader: `uniform vec3 uCam; uniform float uTime; attribute vec4 aSeed; attribute vec3 aCol; varying vec3 vCol; varying vec2 vU;
        mat3 rot(vec3 a){ float cx=cos(a.x),sx=sin(a.x),cy=cos(a.y),sy=sin(a.y),cz=cos(a.z),sz=sin(a.z);
          return mat3(cy*cz, cy*sz, -sy, sx*sy*cz-cx*sz, sx*sy*sz+cx*cz, sx*cy, cx*sy*cz+sx*sz, cx*sy*sz-sx*cz, cx*cy); }
        void main(){
          float t = uTime;
          vec3 c = aSeed.xyz + vec3(t * (0.6 + aSeed.w * 0.5), -t * (0.25 + aSeed.w * 0.2), t * 0.3);
          c.x += sin(t * 0.9 + aSeed.w * 20.0) * 0.8;
          c = mod(c - uCam + vec3(15.0, 2.0, 15.0), vec3(30.0, 12.0, 30.0)) + uCam - vec3(15.0, 2.0, 15.0);
          vec3 p = rot(vec3(t * 1.7 + aSeed.w * 9.0, t * 1.1 + aSeed.w * 4.0, t * 0.7)) * position;
          vU = uv; vCol = aCol * (0.75 + 0.25 * sin(t * 2.0 + aSeed.w * 30.0));
          if (distance(c, uCam) < 1.6) p = vec3(0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(c + p, 1.0);
        }`,
      fragmentShader: `varying vec3 vCol; varying vec2 vU; void main(){ vec2 q = vU * 2.0 - 1.0; if (dot(q, q) > 1.0) discard; gl_FragColor = vec4(vCol, 1.0); }`,
    })
    const o = new THREE.Mesh(ig, m)
    o.frustumCulled = false
    return o
  }, [count])
  return <primitive object={mesh} />
}

/** petals lifting off each rose and tulip garden in its own colour, carried along by the breeze */
export function GardenPetals({ count = 260 }) {
  const mesh = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.11, 0.075, 2, 1)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getX(i)) * 0.45)
    const R = rng(63), n = count * GARDENS.length
    const base = new Float32Array(n * 4), col = new Float32Array(n * 3), c = new THREE.Color()
    GARDENS.forEach((garden, gi) => {
      for (let i = 0; i < count; i++) {
        const k = gi * count + i, u = U0 + Math.sqrt(R()) * (U1 - U0)
        const [x, z] = toWorld(garden, u, (R() * 2 - 1) * halfWidth(u))
        base.set([x, z, R(), R()], k * 4)
        c.set(garden.color).offsetHSL(0, 0, (R() - 0.3) * 0.14)
        col.set([c.r, c.g, c.b], k * 3)
      }
    })
    const ig = new THREE.InstancedBufferGeometry().copy(g)
    ig.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 4))
    ig.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3))
    ig.instanceCount = n
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uTime: windUniforms.uTime },
      vertexShader: `uniform float uTime; attribute vec4 aBase; attribute vec3 aCol; varying vec3 vCol; varying vec2 vU;
        void main(){
          float seed = aBase.z, life = fract(uTime * (0.055 + seed * 0.05) + aBase.w);
          vec3 c = vec3(aBase.x, 0.55 + sin(life * 3.14159) * (0.7 + seed * 1.6), aBase.y);
          c.x += life * 3.6 + sin(uTime * 1.1 + seed * 25.0) * 0.45;
          c.z += life * 1.7 + cos(uTime * 0.9 + seed * 31.0) * 0.4;
          float a = uTime * (1.3 + seed) + seed * 40.0, b = uTime * 0.9 + aBase.w * 20.0;
          vec3 p = position * smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.85, 1.0, life));
          p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
          p.yz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.yz;
          vU = uv; vCol = aCol * (0.9 + 0.3 * sin(a * 1.3));
          if (distance(c, cameraPosition) < 1.2) p = vec3(0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(c + p, 1.0);
        }`,
      fragmentShader: `varying vec3 vCol; varying vec2 vU; void main(){ vec2 q = vU * 2.0 - 1.0; if (dot(q, q) > 1.0) discard; gl_FragColor = vec4(vCol, 1.0); }`,
    })
    const o = new THREE.Mesh(ig, m)
    o.frustumCulled = false
    return o
  }, [count])
  return <primitive object={mesh} />
}
