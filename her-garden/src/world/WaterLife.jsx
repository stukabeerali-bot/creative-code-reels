// Life on the canals: two swans whose necks draw a heart, paper lanterns floating after dark,
// and the wobbling reflections underneath them all.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from './terrain'
import { windUniforms } from '../shaders/wind'
import { tod } from '../night/tod'
import { CANAL, SWANS } from './layout'

/** streaks of light lying on the water, pointing from each thing towards the visitor */
function reflections(points, colour, width, length, strength) {
  const g = new THREE.InstancedBufferGeometry()
  const plane = new THREE.PlaneGeometry(1, 1, 1, 8)
  g.index = plane.index
  g.setAttribute('position', plane.attributes.position)
  g.setAttribute('uv', plane.attributes.uv)
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(points.flatMap(([x, z], i) => [x, z, (i * 0.618) % 1])), 3))
  g.instanceCount = points.length
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: windUniforms.uTime, uColour: { value: new THREE.Color(...colour) }, uStrength: strength, uSize: { value: new THREE.Vector2(width, length) } },
    vertexShader: `attribute vec3 aAt; uniform vec2 uSize; varying vec2 vU; varying float vSeed;
      void main(){
        vec2 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz + aAt.xy;
        vec2 d = normalize(cameraPosition.xz - c), side = vec2(-d.y, d.x);
        vec2 p = c + d * uv.y * uSize.y + side * (uv.x - 0.5) * uSize.x * (1.0 + uv.y * 0.6);
        vU = uv; vSeed = aAt.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(p.x, 0.045, p.y, 1.0);
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uColour; uniform float uStrength; varying vec2 vU; varying float vSeed;
      void main(){
        float x = vU.x - 0.5 + sin(vU.y * 17.0 + uTime * 2.4 + vSeed * 20.0) * 0.14;
        float band = 0.45 + 0.55 * sin(vU.y * 34.0 - uTime * 3.2 + vSeed * 30.0);
        float a = smoothstep(0.42, 0.05, abs(x)) * band * (1.0 - vU.y) * uStrength;
        gl_FragColor = vec4(uColour * a, 1.0);
      }`,
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.frustumCulled = false
  return mesh
}

/** lanterns drifting on all four canals; the stretch in front of the swans is left clear */
function lanternSpots() {
  const R = rng(91), out = []
  for (const [axis, side, count] of [[1, -1, 30], [1, 1, 16], [0, -1, 16], [0, 1, 16]]) {
    for (let i = 0; i < count; i++) {
      const along = (i / (count - 1) - 0.5) * 74 + (R() - 0.5) * 2, across = side * (CANAL + (R() - 0.25) * 3.4)
      if (axis && side < 0 && Math.abs(along) < 4.5) continue
      out.push(axis ? [along, across] : [across, along])
    }
  }
  // a few close to the swans, so they glimmer in the same view
  out.push([-2.3, -111.9], [2.45, -112.1], [-3.2, -116.4], [0.25, -116.9], [3.15, -116.2])
  return out
}

function FloatingLanterns() {
  const mesh = useRef(), o = useMemo(() => new THREE.Object3D(), [])
  const { spots, geo, mat, shine, glow } = useMemo(() => {
    const spots = lanternSpots(), glow = { value: 0 }
    return {
      spots, glow,
      geo: new THREE.CylinderGeometry(0.2, 0.15, 0.3, 10),
      mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.05, 0.42), fog: false }),
      shine: reflections(spots, [2.2, 1.1, 0.35], 0.5, 1.9, glow),
    }
  }, [])
  useFrame(() => {
    const n = tod.uNight.value, t = windUniforms.uTime.value
    mesh.current.visible = shine.visible = n > 0.15
    glow.value = n * 0.85
    if (!mesh.current.visible) return
    spots.forEach(([x, z], i) => {
      o.position.set(x + Math.sin(t * 0.21 + i) * 0.25, 0.17 + Math.sin(t * 1.3 + i * 2.1) * 0.025, z + Math.cos(t * 0.17 + i * 1.7) * 0.2)
      o.scale.setScalar(n)
      o.updateMatrix()
      mesh.current.setMatrixAt(i, o.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={mesh} args={[geo, mat, spots.length]} frustumCulled={false} visible={false} />
      <primitive object={shine} />
    </>
  )
}

const BALL = new THREE.SphereGeometry(1, 18, 14)
const feathers = new THREE.MeshLambertMaterial({ color: '#fbfaf5' })
const beak = new THREE.MeshLambertMaterial({ color: '#e8742c' })
const black = new THREE.MeshBasicMaterial({ color: '#141210' })
// rises from the breast, curves back, then bends forward again: two of them make a heart
const NECK = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  [0.34, 0.2, 0], [0.22, 0.42, 0], [0.11, 0.66, 0], [0.13, 0.88, 0], [0.26, 0.99, 0], [0.38, 0.96, 0],
].map((p) => new THREE.Vector3(...p))), 32, 0.062, 10)

function Swan({ shine }) {
  return (
    <group>
      <mesh geometry={BALL} material={feathers} position={[-0.02, 0.14, 0]} scale={[0.46, 0.2, 0.27]} />
      <mesh geometry={BALL} material={feathers} position={[0.27, 0.17, 0]} scale={[0.19, 0.17, 0.19]} />
      {[-1, 1].map((s) => <mesh key={s} geometry={BALL} material={feathers} position={[-0.13, 0.27, s * 0.17]} rotation={[s * 0.35, 0, 0.22]} scale={[0.36, 0.14, 0.085]} />)}
      <mesh material={feathers} position={[-0.47, 0.27, 0]} rotation-z={1.05}><coneGeometry args={[0.11, 0.3, 10]} /></mesh>
      <mesh geometry={NECK} material={feathers} />
      <mesh geometry={BALL} material={feathers} position={[0.4, 0.945, 0]} scale={[0.1, 0.078, 0.075]} />
      <mesh material={beak} position={[0.515, 0.9, 0]} rotation-z={-2.0}><coneGeometry args={[0.036, 0.14, 8]} /></mesh>
      <mesh geometry={BALL} material={black} position={[0.475, 0.945, 0]} scale={0.032} />
      {[-1, 1].map((s) => <mesh key={s} geometry={BALL} material={black} position={[0.43, 0.97, s * 0.064]} scale={0.013} />)}
      <primitive object={shine} />
    </group>
  )
}

function Swans() {
  const pair = useRef(), left = useRef(), right = useRef(), rings = useRef([])
  const { shines, strength, ring } = useMemo(() => {
    const strength = { value: 0.3 }
    return {
      strength,
      shines: [0, 1].map(() => reflections([[0, 0]], [0.8, 0.82, 0.9], 0.75, 1.5, strength)),
      ring: new THREE.RingGeometry(0.55, 0.585, 36),
    }
  }, [])
  useFrame(() => {
    const t = windUniforms.uTime.value, n = tod.uNight.value
    // white birds keep a soft glow of their own after dark
    feathers.emissive.setRGB(0.55, 0.6, 0.78).multiplyScalar(n)
    pair.current.position.set(SWANS.x + Math.sin(t * 0.09) * 1.3, Math.sin(t * 1.2) * 0.012, SWANS.z + Math.sin(t * 0.13) * 0.35)
    // they part a little, then come back until their heads touch
    const apart = Math.pow(Math.max(0, Math.sin(t * 0.22 - 1.2)), 2) * 0.55, half = 0.54 * 1.2 + apart
    left.current.position.x = -half
    right.current.position.x = half
    strength.value = 0.28 + n * 0.12
    rings.current.forEach((r, i) => {
      const k = (t * 0.28 + i * 0.5) % 1
      r.position.x = i < 2 ? -half : half
      r.scale.setScalar(1 + k * 1.7)
      r.material.opacity = (1 - k) * 0.3
    })
  })
  return (
    <group ref={pair}>
      <group ref={left} scale={1.2}><Swan shine={shines[0]} /></group>
      <group ref={right} rotation-y={Math.PI} scale={1.2}><Swan shine={shines[1]} /></group>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(r) => (rings.current[i] = r)} geometry={ring} rotation-x={-Math.PI / 2} position-y={0.04}>
          <meshBasicMaterial color="#dfefff" transparent depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

export default function WaterLife() {
  return (
    <>
      <Swans />
      <FloatingLanterns />
    </>
  )
}
