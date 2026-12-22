// The night border around the plaza: moonflowers, Brahma Kamal and glowing blooms that open after dark.
import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { tod } from './tod'
import ATLAS from './night-atlas.json'

const KINDS = [['moon_bud', 'moon_open_a', 0.3, 1.2], ['brahma_bud', 'brahma_open', 0.34, 1.1], ['biolum', 'biolum', 0.34, 2.8], ['leaves', 'leaves', 0.4, 0]]

export default function Moonflowers({ count = 260 }) {
  const tex = useLoader(THREE.TextureLoader, '/night/night-atlas.png')
  const mesh = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace
    const R = rng(91), g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    const iPos = new Float32Array(count * 4), iA = new Float32Array(count * 4), iB = new Float32Array(count * 4), iK = new Float32Array(count * 4)
    const rect = (n) => { const r = ATLAS[n]; return [r.u0, 1 - r.v1, r.u1 - r.u0, r.v1 - r.v0] }
    let n = 0
    while (n < count) {
      const a = R() * Math.PI * 2, r = 6.9 + R() * 1.1
      const deg = ((a * 180) / Math.PI + 90 + 360) % 360
      if (Math.abs(((deg + 30) % 60) - 30) * (Math.PI / 180) * r < 1.5) continue   // keep the garden paths open
      const k = KINDS[Math.floor(R() * KINDS.length)]
      const [closed, open, size, glow] = k
      iPos.set([Math.cos(a) * r, Math.sin(a) * r, closed === 'leaves' ? 0 : 0.04 + R() * 0.2, size * (0.75 + R() * 0.5)], n * 4)
      iA.set(rect(closed), n * 4); iB.set(rect(open), n * 4)
      iK.set([glow, R(), ATLAS[closed].aspect, ATLAS[open].aspect], n * 4)
      n++
    }
    for (const [name, arr] of [['iPos', iPos], ['iA', iA], ['iB', iB], ['iK', iK]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, 4))
    g.instanceCount = count
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { uMap: { value: tex }, uNight: tod.uNight, uLight: tod.uLight },
      vertexShader: /* glsl */ `
        uniform float uNight; attribute vec4 iPos, iA, iB, iK; varying vec2 vA, vB; varying float vOpen, vGlow;
        void main(){
          float o = smoothstep(0.0, 1.0, (uNight - 0.2 - iK.y * 0.4) / 0.35);
          vOpen = o; vGlow = iK.x;
          float asp = mix(iK.z, iK.w, o), s = iPos.w * mix(0.75, 1.0, o);
          vec3 root = vec3(iPos.x, iPos.z, iPos.y);
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 p = root + right * position.x * s * asp + up * position.y * s;
          vec2 uv0 = vec2(position.x + 0.5, position.y);
          vA = iA.xy + uv0 * iA.zw; vB = iB.xy + uv0 * iB.zw;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `uniform sampler2D uMap; uniform float uNight; uniform vec3 uLight; varying vec2 vA, vB; varying float vOpen, vGlow;
        void main(){
          vec4 t = mix(texture2D(uMap, vA), texture2D(uMap, vB), vOpen);
          if (t.a < 0.5) discard;
          gl_FragColor = vec4(t.rgb * uLight * (1.0 + vGlow * uNight * vOpen), 1.0);
        }`,
    })
    const out = new THREE.Mesh(g, m)
    out.frustumCulled = false
    return out
  }, [tex, count])
  return <primitive object={mesh} />
}
