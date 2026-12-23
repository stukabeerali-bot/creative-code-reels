// Every bloom in the six gardens: one instanced draw call of photo cards that always face the
// visitor (also from the air). After sunset each one turns into its glowing night twin.
import { useEffect, useMemo } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { windUniforms, windGLSL } from '../shaders/wind'
import { tod } from '../night/tod'
import { ATLAS, GARDENS, BLOOMS, FIELDS, plantGardens, plantField, fieldWorld, flowerGrid } from './layout'
import { rng } from './terrain'
import { live } from '../store'

const vert = /* glsl */ `
  ${windGLSL}
  uniform float uNight, uHitTime, uGrow;
  uniform vec2 uHit;
  attribute vec4 aPos;   // x, z, height, seed
  attribute vec3 aLook;  // atlas cell, roll, flip
  varying vec2 vDay, vNightUv; varying float vK, vShade, vDist;
  vec2 cellUv(float cell, vec2 q) { return (vec2(mod(cell, 4.0), 5.0 - floor(cell / 4.0)) + q) * vec2(0.25, 1.0 / 6.0); }
  void main() {
    float h = aPos.z, seed = aPos.w;
    float near = distance(vec2(aPos.x, aPos.y), uHit);
    float since = uTime - uHitTime;
    h *= 1.0 + step(near, 0.05) * exp(-since * 2.5) * abs(sin(since * 11.0)) * 0.45;  // a tapped flower bounces
    vec3 centre = vec3(aPos.x, h * 0.5, aPos.y);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec2 l = position.xy * h * vec2(uGrow, 1.0);
    float c = cos(aLook.y), s = sin(aLook.y);
    l = vec2(c * l.x - s * l.y, s * l.x + c * l.y);
    vec3 wp = centre + right * l.x + up * l.y;
    float k = position.y + 0.5;
    wp.xz += windAt(centre.xz, k, 0.07, uTime);
    float dist = distance(centre, cameraPosition);
    if (dist < 0.65) wp = centre;                 // never fill the lens with one card
    vec2 q = position.xy + 0.5;
    if (aLook.z < 0.0) q.x = 1.0 - q.x;
    q = q * 0.996 + 0.002;
    vDay = cellUv(aLook.x, q);
    vNightUv = cellUv(aLook.x + 1.0, q);
    vK = smoothstep(0.0, 1.0, (uNight - 0.1 - seed * 0.45) / 0.35);
    vShade = 0.86 + seed * 0.24;
    vDist = dist;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`
const frag = /* glsl */ `
  uniform sampler2D uMap; uniform vec3 uLight, uFog; uniform vec2 uFogRange; uniform float uNight, uCut;
  varying vec2 vDay, vNightUv; varying float vK, vShade, vDist;
  void main() {
    vec4 day = texture2D(uMap, vDay), night = texture2D(uMap, vNightUv);
    vec4 t = mix(day, night, vK);
    // distant cards keep their weight as mipmaps thin the alpha out
    float a = t.a * (1.0 + clamp(vDist / 40.0, 0.0, 1.2));
    if (a < uCut) discard;
    // pale petals need far less glow than dark ones, or they turn into white blobs
    float pale = min(night.r, min(night.g, night.b));
    vec3 sunlit = min(day.rgb * uLight * vShade, vec3(0.92));   // keeps white petals from bleaching
    vec3 col = mix(sunlit, night.rgb * (1.0 + 1.3 * uNight * (1.0 - smoothstep(0.08, 0.6, pale) * 0.85)) * vShade, vK);
    float f = smoothstep(uFogRange.x, uFogRange.y, vDist);
    gl_FragColor = vec4(mix(col, uFog, f), clamp((a - 0.5) / max(fwidth(a), 1e-4) + 0.5, 0.0, 1.0));
  }
`

export function layer(items, cellOf, tex, uniforms, msaa) {
  const g = new THREE.InstancedBufferGeometry()
  const plane = new THREE.PlaneGeometry(1, 1)
  g.index = plane.index
  g.setAttribute('position', plane.attributes.position)
  const pos = new Float32Array(items.length * 4), look = new Float32Array(items.length * 3)
  items.forEach((f, i) => {
    pos.set([f.x, f.z, f.h, f.seed], i * 4)
    look.set([cellOf(f), f.roll, f.flip], i * 3)
  })
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 4))
  g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 3))
  g.instanceCount = items.length
  const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uGrow: { value: 1 }, ...uniforms, uMap: { value: tex }, uCut: { value: msaa ? 0.25 : 0.5 } } })
  m.alphaToCoverage = msaa
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  return mesh
}

export default function Flowers({ step, msaa }) {
  const tex = useLoader(THREE.TextureLoader, '/dutch/atlas.webp')
  const { meshes, far, flowers, uniforms } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    tex.needsUpdate = true
    const planted = plantGardens(step), leaves = planted.leaves
    const fields = FIELDS.map((f) => plantField(f, step))
    const flowers = planted.flowers.concat(...fields)
    const uniforms = {
      ...windUniforms, uNight: tod.uNight, uLight: tod.uLight, uFog: tod.uFog, uFogRange: tod.uFogRange,
      uHit: { value: new THREE.Vector2(1e5, 1e5) }, uHitTime: { value: -100 },
    }
    return {
      flowers, uniforms,
      // each windmill field is its own draw call, skipped when out of view and thinned when far
      far: FIELDS.map((f, i) => {
        const R = rng(5 + i), list = fields[i].slice()
        for (let j = list.length - 1; j > 0; j--) { const n = Math.floor(R() * (j + 1)); [list[j], list[n]] = [list[n], list[j]] }
        const mesh = layer(list, (b) => BLOOMS[b.g].cell, tex, uniforms, msaa)
        const [x, z] = fieldWorld(f, 79, 0)
        mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 0.3, z), 32)
        mesh.frustumCulled = true
        return { mesh, count: list.length }
      }),
      meshes: [layer(leaves, () => ATLAS.leaves, tex, uniforms, msaa), layer(flowers, (f) => BLOOMS[f.g].cell, tex, uniforms, msaa)],
    }
  }, [tex, step, msaa])

  useFrame(({ camera }) => {
    for (const { mesh, count } of far) {
      const keep = THREE.MathUtils.clamp(1 - (camera.position.distanceTo(mesh.geometry.boundingSphere.center) - 40) / 120, 0.4, 1)
      mesh.geometry.instanceCount = Math.round(count * keep)
      mesh.material.uniforms.uGrow.value = 1 / Math.sqrt(keep)
    }
  })
  useEffect(() => {
    live.pickFlower = flowerGrid(flowers)
    live.hit = (f) => { uniforms.uHit.value.set(f.x, f.z); uniforms.uHitTime.value = windUniforms.uTime.value }
    // butterflies rest on flowers beside the paths
    live.flowerHeads = flowers.filter((f, i) => i % 17 === 0 && Math.hypot(f.x, f.z) < 26).map((f) => ({ x: f.x, y: f.h * 0.8, z: f.z, s: 0.5, type: BLOOMS[f.g].kind }))
    live.counts = GARDENS.map((_, i) => flowers.filter((f) => f.g === i).length)
    return () => { live.flowerHeads = []; live.pickFlower = null }
  }, [flowers, uniforms])

  return meshes.concat(far.map((f) => f.mesh)).map((m, i) => <primitive key={i} object={m} />)
}
