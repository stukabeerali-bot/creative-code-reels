// Time of day, shared by sky, lights, flowers, fireflies and the colour grade.
// value: 0 = day, 1 = sunset, 2 = night, and anything in between.
import * as THREE from 'three'

export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

export const tod = {
  value: 0,
  uDusk: { value: 0 },
  uNight: { value: 0 },
  uLight: { value: new THREE.Color(1, 1, 1) },     // tint for the photo flowers and grass
  uFog: { value: new THREE.Color('#cfe2f2') },
  uFogRange: { value: new THREE.Vector2(55, 420) },
}
export const SUN = new THREE.Vector3(0.4, 0.75, 0.5).normalize()
export const MOON = new THREE.Vector3(0.14, 0.17, -0.97).normalize()
export const NIGHT_TINT = new THREE.Vector3(0.2, 0.25, 0.4)

const SUN_DAY = new THREE.Vector3(0.4, 0.75, 0.5).normalize(), SUN_SET = new THREE.Vector3(-0.8, 0.14, -0.55).normalize()
const L_DAY = new THREE.Color(1.02, 1.0, 0.97), L_SET = new THREE.Color(1.08, 0.86, 0.68), L_NIGHT = new THREE.Color(1, 1, 1)
const F_DAY = new THREE.Color('#cfe2f2'), F_SET = new THREE.Color('#e3a183'), F_NIGHT = new THREE.Color('#5d6894')

export function setTod(v) {
  tod.value = v
  const dusk = sm(0, 1, v) * (1 - sm(1.35, 1.9, v)), night = sm(1.15, 2, v)
  tod.uDusk.value = dusk
  tod.uNight.value = night
  SUN.copy(SUN_DAY).lerp(SUN_SET, sm(0, 1, v)).lerp(MOON, night).normalize()
  tod.uLight.value.copy(L_DAY).lerp(L_SET, sm(0, 1, v)).lerp(L_NIGHT, night)
  tod.uFog.value.copy(F_DAY).lerp(F_SET, sm(0, 1, v)).lerp(F_NIGHT, night)
}
setTod(0)
