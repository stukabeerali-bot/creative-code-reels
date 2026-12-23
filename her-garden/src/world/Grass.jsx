import { useMemo } from 'react'
import * as THREE from 'three'
import { rng } from './terrain'
import { windUniforms, windGLSL } from '../shaders/wind'
import { tod } from '../night/tod'
import { bedAt, OPEN_GAPS, PLAZA_R } from './layout'

/** short, soft grass on the lawns only: never on soil, paths or paving */
export default function Grass({ count }) {
  const mesh = useMemo(() => {
    const blade = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, -0.3, 0.55, 0, 0.3, 0.55, 0, 0, 1, 0])
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(blade, 3))
    g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
    const R = rng(31), off = new Float32Array(count * 4), shp = new Float32Array(count * 3)
    let n = 0
    for (let tries = 0; n < count && tries < count * 5; tries++) {
      const r = PLAZA_R + 0.3 + Math.pow(R(), 1.25) * (53 - PLAZA_R), a = R() * Math.PI * 2
      const x = Math.cos(a) * r, z = Math.sin(a) * r
      if (r > 8.2 && r < 9.7) continue                       // ring path
      const bed = bedAt(x, z)
      if (bed) continue
      if (r > 9 && OPEN_GAPS.some((g) => Math.abs(((((Math.atan2(x, -z) * 180) / Math.PI - g + 540) % 360) - 180) * (Math.PI / 180) * r) < 0.8)) continue
      if (r < 13 && Math.abs(((Math.atan2(x, -z) * 180) / Math.PI + 360 + 30) % 60 - 30) * (Math.PI / 180) * r < 1.4) continue // entrance paths
      off.set([x, z, R() * Math.PI, R()], n * 4)
      shp.set([0.07 + R() * 0.13, 0.025 + R() * 0.02, R()], n * 3)
      n++
    }
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4))
    g.setAttribute('aShape', new THREE.InstancedBufferAttribute(shp, 3))
    g.instanceCount = n
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...windUniforms, uLight: tod.uLight, uFog: tod.uFog, uFogRange: tod.uFogRange },
      vertexShader: /* glsl */ `${windGLSL}
        attribute vec4 aOff; attribute vec3 aShape; varying float vK, vSeed, vDist;
        void main(){
          float k = position.y, c = cos(aOff.z), s = sin(aOff.z), x = position.x * aShape.y;
          vec3 wp = vec3(aOff.x + c * x, k * aShape.x, aOff.y + s * x);
          wp.xz += windAt(aOff.xy, k, 0.35 * aShape.x, uTime) + pointerPush(aOff.xy, k, 0.2);
          vK = k; vSeed = aShape.z;
          vec4 mv = viewMatrix * vec4(wp, 1.0); vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `uniform vec3 uLight, uFog; uniform vec2 uFogRange; varying float vK, vSeed, vDist;
        void main(){
          vec3 col = mix(vec3(0.08, 0.17, 0.03), mix(vec3(0.26, 0.45, 0.09), vec3(0.4, 0.5, 0.13), vSeed), vK) * uLight;
          gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogRange.x, uFogRange.y, vDist)), 1.0);
        }`,
    })
    const out = new THREE.Mesh(g, m)
    out.frustumCulled = false
    return out
  }, [count])
  return <primitive object={mesh} />
}
