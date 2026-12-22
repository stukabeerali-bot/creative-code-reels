import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from './terrain'
import { tod, SUN, MOON, NIGHT_TINT } from '../night/tod'

export function Sky() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN }, uMoon: { value: MOON }, uDusk: tod.uDusk, uNight: tod.uNight, uTint: { value: NIGHT_TINT } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `uniform vec3 uSun, uMoon, uTint; uniform float uDusk, uNight; varying vec3 vD;
      float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){
        vec3 V = normalize(vD);
        float h = max(V.y, 0.0), sd = max(dot(V, uSun), 0.0);
        // blue day sky
        vec3 c = mix(vec3(0.62, 0.77, 0.9), vec3(0.16, 0.41, 0.78), pow(smoothstep(0.0, 0.7, h), 0.7));
        c += vec3(1.0, 0.95, 0.8) * (pow(sd, 1500.0) * 2.0 + pow(sd, 40.0) * 0.12);
        // sunset: orange horizon, pink and violet above
        vec3 cd = mix(vec3(1.0, 0.45, 0.17), vec3(0.83, 0.25, 0.3), smoothstep(0.0, 0.16, h));
        cd = mix(cd, vec3(0.1, 0.08, 0.27), pow(smoothstep(0.1, 0.7, h), 0.8));
        cd += vec3(1.0, 0.55, 0.2) * (pow(sd, 6.0) * 0.4 + pow(sd, 900.0) * 3.0);
        c = mix(c, cd, uDusk);
        // night, divided by the grade tint so stars and moon come out right
        vec3 nl = mix(vec3(0.05, 0.075, 0.16), vec3(0.01, 0.014, 0.045), pow(smoothstep(0.0, 0.6, h), 0.7)) / uTint;
        vec3 g = V * 300.0; float r = hash3(floor(g));
        float star = step(0.996, r) * smoothstep(0.5, 0.05, length(fract(g) - 0.5)) * (1.5 + 4.0 * hash3(floor(g) + 7.0)) * smoothstep(0.03, 0.2, h);
        float md = dot(V, uMoon);
        nl += vec3(star) + vec3(1.0, 0.97, 0.9) * smoothstep(0.99945, 0.99956, md) * 2.6
            + vec3(0.3, 0.36, 0.55) * (pow(max(md, 0.0), 900.0) * 0.5 + pow(max(md, 0.0), 30.0) * 0.1) / uTint;
        gl_FragColor = vec4(mix(c, nl, uNight), 1.0);
      }`,
  }), [])
  const mesh = useRef()
  useFrame(({ camera }) => mesh.current.position.copy(camera.position))
  return <mesh ref={mesh} material={mat} scale={800} renderOrder={-10}><sphereGeometry args={[1, 40, 24]} /></mesh>
}

function cloudTexture() {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 256
  const g = c.getContext('2d'), R = rng(3)
  for (let i = 0; i < 26; i++) {
    const x = 100 + R() * 310, y = 125 + (R() - 0.4) * 60, r = 30 + R() * 55
    const grd = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r)
    grd.addColorStop(0, 'rgba(255,255,255,0.95)')
    grd.addColorStop(0.55, 'rgba(250,252,255,0.65)')
    grd.addColorStop(1, 'rgba(240,246,255,0)')
    g.fillStyle = grd
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const DUSK = new THREE.Color('#ff9a8a'), WHITE = new THREE.Color('#ffffff')
export function Clouds() {
  const tex = useMemo(cloudTexture, [])
  const clouds = useMemo(() => {
    const R = rng(12)
    return Array.from({ length: 22 }, () => {
      const a = R() * Math.PI * 2, d = 300 + R() * 180
      return { x: Math.cos(a) * d, y: 60 + R() * 110, z: Math.sin(a) * d, s: 80 + R() * 110, speed: 0.6 + R() * 0.9, o: 0.7 + R() * 0.3 }
    })
  }, [])
  const refs = useRef([])
  useFrame((_, dt) => {
    clouds.forEach((c, i) => {
      const r = refs.current[i]
      if (!r) return
      c.x += c.speed * Math.max(0, Math.min(dt, 0.1))
      if (c.x > 500) c.x = -500
      r.position.x = c.x
      r.material.opacity = c.o * (1 - 0.85 * tod.uNight.value)
      r.material.color.copy(WHITE).lerp(DUSK, tod.uDusk.value)
    })
  })
  return clouds.map((c, i) => (
    <sprite key={i} ref={(r) => (refs.current[i] = r)} position={[c.x, c.y, c.z]} scale={[c.s, c.s * 0.45, 1]} renderOrder={-5}>
      <spriteMaterial map={tex} transparent opacity={c.o} depthWrite={false} fog={false} />
    </sprite>
  ))
}
