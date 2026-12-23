// The canals around the estate: moving ripples that reflect the sky by day, at sunset and by night.
import { useMemo } from 'react'
import * as THREE from 'three'
import { windUniforms } from '../shaders/wind'
import { tod, SUN, MOON, NIGHT_TINT } from '../night/tod'
import { CANAL, CANAL_HALF } from './layout'

const LENGTH = 840
const vert = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`
const frag = /* glsl */ `
  uniform float uTime, uDusk, uNight; uniform vec3 uSun, uMoon, uTint, uFog; uniform vec2 uFogRange;
  varying vec3 vW;
  vec2 wave(vec2 p, vec2 d, float k, float speed, float a) { return d * k * a * cos(dot(p, d) * k + uTime * speed); }
  void main() {
    vec2 p = vW.xz;
    float dist = distance(vW, cameraPosition), calm = 1.0 - smoothstep(30.0, 220.0, dist) * 0.75;
    vec2 slope = (wave(p, vec2(0.86, 0.51), 1.7, 1.3, 0.035) + wave(p, vec2(-0.42, 0.91), 2.9, 1.9, 0.018)
                + wave(p, vec2(0.17, -0.98), 5.3, 2.7, 0.008) + wave(p, vec2(-0.95, -0.31), 0.8, 0.9, 0.05)) * calm;
    vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y)), V = normalize(cameraPosition - vW), R = reflect(-V, N);
    float h = clamp(R.y, 0.0, 1.0);
    vec3 sky = mix(vec3(0.62, 0.77, 0.9), vec3(0.16, 0.41, 0.78), pow(h, 0.5));
    sky = mix(sky, mix(vec3(1.0, 0.45, 0.2), vec3(0.2, 0.1, 0.3), pow(h, 0.5)), uDusk);
    sky = mix(sky, vec3(0.3, 0.38, 0.55), uNight);
    float fresnel = 0.22 + 0.78 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
    vec3 col = mix(mix(vec3(0.025, 0.13, 0.17), vec3(0.1, 0.22, 0.34), uNight), sky, fresnel);
    col += sky * clamp((slope.x + slope.y) * 1.4, -0.12, 0.2);          // ripples you can see from above
    col += vec3(1.0, 0.9, 0.7) * pow(max(dot(R, uSun), 0.0), 180.0) * 1.2 * (1.0 - uNight);
    col += vec3(0.6, 0.7, 1.0) * pow(max(dot(R, uMoon), 0.0), 140.0) * 2.0 * uNight;
    // a broken, sparkling path of light under the moon, and under the setting sun
    vec2 toward = normalize(R.xz);
    float sparkle = smoothstep(0.62, 1.0, 0.5 + 0.5 * sin(p.x * 5.1 + uTime * 1.7 + sin(p.y * 2.3)) * sin(p.y * 6.7 - uTime * 2.3 + sin(p.x * 1.9))) * calm;
    col += vec3(0.75, 0.83, 1.0) * pow(max(dot(toward, normalize(uMoon.xz)), 0.0), 110.0) * (0.22 + 1.7 * sparkle) * uNight;
    col += vec3(1.0, 0.55, 0.22) * pow(max(dot(toward, normalize(uSun.xz)), 0.0), 60.0) * (0.25 + 1.6 * sparkle) * uDusk;
    gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogRange.x, uFogRange.y, dist)), 1.0);
  }
`
const bank = new THREE.MeshLambertMaterial({ color: '#6b5636' })

export default function Water() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: { uTime: windUniforms.uTime, uDusk: tod.uDusk, uNight: tod.uNight, uSun: { value: SUN }, uMoon: { value: MOON }, uTint: { value: NIGHT_TINT }, uFog: tod.uFog, uFogRange: tod.uFogRange },
  }), [])
  return [[0, -1], [0, 1], [1, -1], [1, 1]].map(([axis, side]) => (
    <group key={`${axis}${side}`} position={axis ? [side * CANAL, 0, 0] : [0, 0, side * CANAL]} rotation-y={axis ? Math.PI / 2 : 0}>
      <mesh material={mat} position-y={0.02} rotation-x={-Math.PI / 2}><planeGeometry args={[LENGTH, CANAL_HALF * 2]} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={bank} position={[0, 0.014, s * (CANAL_HALF + 0.45)]} rotation-x={-Math.PI / 2}><planeGeometry args={[LENGTH, 0.9]} /></mesh>
      ))}
    </group>
  ))
}
