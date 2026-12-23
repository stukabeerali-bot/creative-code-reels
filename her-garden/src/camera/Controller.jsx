// Exploring the estate: walking (keyboard, mouse drag, scroll, touch joystick), the aerial map,
// smooth travel between places, and tapping flowers, rabbits and signpost arrows.
import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useGarden, live, input } from '../store'
import { windUniforms } from '../shaders/wind'
import { GARDENS, BLOOMS, FIELDS, SPOTS, BENCH, HOME_VIEW, gardenView, bedAt, fieldAt, clampWalk } from '../world/layout'
import { chime } from '../audio/ambience'
import { params } from '../config'
import { LOVE_BOX } from '../love/places'
import { WORDS } from '../love/words'

const EYE = 1.55, SIT_EYE = 1.12
const clamp = THREE.MathUtils.clamp
const RABBIT_LINES = ['wiggles her nose at you!', 'does a happy twirl for you!', 'thinks you smell like roses.', 'would like to walk with you.', 'found you a lucky petal!']
const RABBIT_NAMES = ['Clover', 'Biscuit', 'Poppy', 'Mochi', 'Hazel', 'Pip']

function viewOf(to, portrait) {
  if (to === 'signpost') return { ...HOME_VIEW, z: portrait ? 6.5 : HOME_VIEW.z }
  const field = [...FIELDS, ...SPOTS].find((f) => f.id === to)
  if (field) return { ...field.view }
  return gardenView(GARDENS.find((g) => g.id === to))
}
function walkQuat(yaw, pitch, out) {
  return out.setFromEuler(new THREE.Euler(pitch, -yaw, 0, 'YXZ'))
}

export default function Controller() {
  const { camera, gl, size } = useThree()
  const portrait = size.width < size.height
  const s = useMemo(() => ({
    ...viewOf('signpost', window.innerWidth < window.innerHeight),
    scroll: 0, active: 0, sitting: 0, looked: false, keys: new Set(), pointers: new Map(), travel: null, focus: null, f: 0, last: '', seen: 0,
    map: { x: 0, z: 0, az: 0, tilt: 0.62, dist: 85 },
    pos: new THREE.Vector3(), quat: new THREE.Quaternion(),
  }), [])
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), w: new THREE.Vector3(), q: new THREE.Quaternion(), ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), m: new THREE.Matrix4() }), [])

  useEffect(() => {
    camera.fov = portrait ? clamp(55 / Math.pow(size.width / size.height, 0.45), 55, 78) : 55
    camera.updateProjectionMatrix()
  }, [camera, size, portrait])

  const pose = (pos, quat) => {
    const { mode } = useGarden.getState()
    if (mode === 'aerial') {
      const m = s.map, d = m.dist * (size.width < size.height ? 1.45 : 1)
      pos.set(m.x - Math.sin(m.az) * Math.sin(m.tilt) * d, Math.cos(m.tilt) * d, m.z + Math.cos(m.az) * Math.sin(m.tilt) * d)
      quat.setFromRotationMatrix(tmp.m.lookAt(pos, tmp.w.set(m.x, 0, m.z), camera.up))
    } else if (useGarden.getState().seated) {
      pos.set(BENCH.x, SIT_EYE, BENCH.z)
      walkQuat(s.yaw, s.pitch, quat)
    } else {
      pos.set(s.x, EYE, s.z)
      walkQuat(s.yaw, s.pitch, quat)
    }
  }
  const startTravel = (dur, arrive) => {
    s.travel = { t: 0, dur, from: camera.position.clone(), fromQ: camera.quaternion.clone(), arrive }
    s.focus = null; s.f = 0; s.scroll = 0
  }

  // the map either looks over the gardens or reads the message in roses beyond the south canal
  const frame = (love) => {
    const m = s.map
    if (!love) { Object.assign(m, { x: 0, z: 0, az: 0, tilt: 0.62, dist: 95 }); return }
    const portrait = size.width < size.height, t = Math.tan((camera.fov * Math.PI) / 360)
    const d = Math.max((LOVE_BOX.half * 1.07) / (t * (size.width / size.height)), ((LOVE_BOX.z1 - LOVE_BOX.z0) * 0.72) / t)
    Object.assign(m, { x: 0, z: (LOVE_BOX.z0 + LOVE_BOX.z1) / 2, az: 0, tilt: 0.12, dist: d / (portrait ? 1.45 : 1) })
  }

  // opening glide from above the gardens down to the signpost
  useEffect(() => {
    if (params.has('nointro')) return
    camera.position.set(14, 30, 46)
    camera.lookAt(0, 0, -6)
    startTravel(5.5, null)
    useGarden.getState().set({ mode: 'travel' })
  }, [])

  // travel requests from the signpost, the menu and the map; switching the map on and off
  useEffect(() => useGarden.subscribe((st, prev) => {
    // sitting down on the bench, facing north to the moon, and getting up again
    if (st.seated && !prev.seated) {
      s.yaw = 0; s.pitch = 0.04; s.sitting = 0; s.looked = false; s.last = 'bench'
      startTravel(2.2, null)
    } else if (!st.seated && prev.seated) {
      s.x = BENCH.x; s.z = BENCH.z + 2.6; s.pitch = -0.24
      if (st.mode === 'walk' && st.request === prev.request) startTravel(1.4, null)
    }
    if (st.request !== prev.request && st.request) {
      const to = st.request.to
      Object.assign(s, viewOf(to, size.width < size.height))
      s.last = to
      if (st.ending && to === 'signpost') s.pitch = 0.17
      startTravel(2.6, to)
      useGarden.setState({ mode: 'travel', place: null })
    } else if (st.mode !== prev.mode && (st.mode === 'aerial' || prev.mode === 'aerial') && st.mode !== 'travel') {
      if (st.mode === 'aerial') {
        s.map.x = s.x * 0.5; s.map.z = s.z * 0.5; s.map.az = s.yaw
        // the first time the map opens, it shows the message
        if (!s.sawLove) { s.sawLove = true; useGarden.setState({ love: true }) }
      }
      startTravel(1.4, null)
    }
    if (st.love !== prev.love && st.mode === 'aerial') { frame(st.love); startTravel(1.6, null) }
    if (st.card === null && prev.card) s.focus = null
  }), [s, camera, size])

  useEffect(() => {
    const el = gl.domElement
    const state = () => useGarden.getState()
    const rayAt = (e) => {
      const r = el.getBoundingClientRect()
      tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      tmp.ray.setFromCamera(tmp.ndc, camera)
      return tmp.ray
    }
    const groundAt = (ray) => {
      const t = -ray.ray.origin.y / ray.ray.direction.y
      return t > 0 && t < 400 ? ray.ray.at(t, tmp.v) : null
    }
    /** what is under the pointer: a signpost arrow, a rabbit or a flower */
    const under = (e) => {
      const ray = rayAt(e)
      let hit = null
      for (const t of live.targets) {
        const h = t.object && ray.intersectObject(t.object, true)[0]
        if (h && h.distance < (t.reach || Infinity) && (!hit || h.distance < hit.distance)) hit = { kind: 'target', distance: h.distance, t }
      }
      if (hit) return hit
      for (const r of live.rabbits) {
        const d = ray.ray.distanceSqToPoint(r.centre), dist = ray.ray.origin.distanceTo(r.centre)
        if (d < 0.16 + dist * 0.004 && dist < 30 && (!hit || dist < hit.distance)) hit = { kind: 'rabbit', distance: dist, r }
      }
      if (hit) return hit
      const f = live.pickFlower?.(ray.ray.origin, ray.ray.direction)
      return f ? { kind: 'flower', f } : null
    }
    const tap = (e) => {
      const st = state()
      if (st.mode === 'aerial') {
        const p = groundAt(rayAt(e))
        if (!p) return
        const bed = bedAt(p.x, p.z)
        if (bed) st.travel(GARDENS[bed.index].id)
        else if (fieldAt(p.x, p.z)) st.travel(fieldAt(p.x, p.z).id)
        else if (Math.hypot(p.x, p.z) < 10) st.travel('signpost')
        return
      }
      if (live.starHit?.(rayAt(e).ray)) {
        s.wish = ((s.wish ?? -1) + 1) % WORDS.wishes.length
        chime('flower')
        st.set({ card: { kind: 'wish', title: 'Make a wish ✨', text: WORDS.wishes[s.wish] }, menu: false })
        return
      }
      const hit = under(e)
      if (!hit) { st.set({ card: null, menu: false, soundPanel: false, reasons: false }); return }
      if (hit.kind === 'target') return hit.t.onPick()
      if (st.seated) return
      if (hit.kind === 'rabbit') {
        hit.r.react()
        live.burst?.(tmp.v.copy(hit.r.centre).setY(hit.r.centre.y + 0.3), '#ffd1dc', true)
        chime('rabbit')
        const i = [...live.rabbits].indexOf(hit.r)
        s.focus = null
        st.set({ card: { kind: 'rabbit', title: RABBIT_NAMES[i % RABBIT_NAMES.length], text: RABBIT_LINES[Math.floor(Math.random() * RABBIT_LINES.length)] }, menu: false })
        return
      }
      const f = hit.f, g = BLOOMS[f.g]
      live.hit?.(f)
      live.burst?.(tmp.v.set(f.x, f.h * 0.8, f.z), g.color, true)
      chime('flower')
      const dx = camera.position.x - f.x, dz = camera.position.z - f.z, len = Math.hypot(dx, dz) || 1
      const pos = new THREE.Vector3(f.x + (dx / len) * 1.25, f.h + 0.5, f.z + (dz / len) * 1.25)
      const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, new THREE.Vector3(f.x, f.h * 0.6, f.z), camera.up))
      s.focus = { pos, quat }
      st.set({ card: { kind: 'flower', garden: f.g, fact: Math.floor(Math.random() * g.facts.length) }, menu: false })
    }
    const leave = () => { if (state().card) state().set({ card: null }); s.focus = null }

    const onDown = (e) => {
      el.setPointerCapture?.(e.pointerId)
      s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: 0, button: e.button, multi: s.pointers.size > 0 })
      if (s.pointers.size > 1) for (const p of s.pointers.values()) p.multi = true
    }
    const onMove = (e) => {
      const p = s.pointers.get(e.pointerId)
      const st = state()
      if (!p) {
        if (e.pointerType !== 'mouse' || st.mode !== 'walk') return
        const g = groundAt(rayAt(e))
        if (g) { windUniforms.uPointer.value.copy(g); s.seen = live.time }
        if (performance.now() - (s.hover || 0) > 90) { s.hover = performance.now(); el.style.cursor = under(e) ? 'pointer' : 'grab' }
        return
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y
      const others = [...s.pointers.entries()].filter(([id]) => id !== e.pointerId).map(([, o]) => o)
      p.moved = Math.max(p.moved, Math.hypot(e.clientX - p.sx, e.clientY - p.sy))
      if (st.mode === 'aerial') {
        const m = s.map
        if (others.length) {                         // pinch to zoom, twist to turn
          const o = others[0]
          const before = Math.hypot(p.x - o.x, p.y - o.y), after = Math.hypot(e.clientX - o.x, e.clientY - o.y)
          if (after > 10) m.dist = clamp((m.dist * before) / after, 18, 190)
          m.az += Math.atan2(p.y - o.y, p.x - o.x) - Math.atan2(e.clientY - o.y, e.clientX - o.x)
        } else if (p.button === 2 || e.shiftKey) {   // turn and tilt
          m.az += dx * 0.006
          m.tilt = clamp(m.tilt - dy * 0.004, 0.05, 1.15)
        } else {                                     // pan: the view moves the way the finger does
          const k = (m.dist / size.height) * 1.1, c = Math.cos(m.az), sn = Math.sin(m.az)
          m.x = clamp(m.x + (dx * c - dy * sn) * k, -90, 90)
          m.z = clamp(m.z + (dx * sn + dy * c) * k, -90, 170)
        }
      } else if (p.moved > 4 && st.mode === 'walk') {
        leave()
        el.style.cursor = 'grabbing'
        s.active = performance.now(); s.looked = true
        const k = (e.pointerType === 'mouse' ? 1.6 : 2.6) / Math.max(size.height, 500)
        // drag right to look right, drag down to look down
        s.yaw += dx * k
        s.pitch = clamp(s.pitch - dy * k, -0.75, 0.6)
      }
      p.x = e.clientX; p.y = e.clientY
    }
    const onUp = (e) => {
      const p = s.pointers.get(e.pointerId)
      s.pointers.delete(e.pointerId)
      el.style.cursor = 'grab'
      if (p && e.type === 'pointerup' && !p.multi && p.button === 0 && p.moved < 9 && performance.now() - p.t < 600 && state().mode !== 'travel') tap(e)
    }
    const onWheel = (e) => {
      e.preventDefault()
      const d = e.deltaY * (e.deltaMode === 1 ? 32 : 1)
      const { mode } = state()
      if (mode === 'aerial') s.map.dist = clamp(s.map.dist * Math.exp(d * 0.0012), 18, 190)
      else if (mode === 'walk') { s.active = performance.now(); leave(); s.scroll = clamp(s.scroll + d * 0.012, -9, 9) }
    }
    const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)
    const onKeyDown = (e) => {
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || !state().entered) return
      if (e.code === 'Escape') { leave(); state().set({ menu: false, soundPanel: false, reasons: false, bouquetOpen: false, seated: false }) }
      if (e.code === 'KeyM' && !e.repeat) state().toggleAerial()
      if (e.code.startsWith('Arrow')) e.preventDefault()
      s.keys.add(e.code)
    }
    const onKeyUp = (e) => s.keys.delete(e.code)
    const onBlur = () => { s.keys.clear(); s.pointers.clear() }
    const onMenu = (e) => e.preventDefault()
    el.style.cursor = 'grab'
    const on = [[el, 'pointerdown', onDown], [el, 'pointermove', onMove], [el, 'pointerup', onUp], [el, 'pointercancel', onUp], [el, 'wheel', onWheel], [el, 'contextmenu', onMenu], [window, 'keydown', onKeyDown], [window, 'keyup', onKeyUp], [window, 'blur', onBlur]]
    on.forEach(([t, n, f]) => t.addEventListener(n, f, n === 'wheel' ? { passive: false } : undefined))
    return () => on.forEach(([t, n, f]) => t.removeEventListener(n, f))
  }, [camera, gl, size, s, tmp])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1)
    const st = useGarden.getState(), k = s.keys
    const axis = (a, b, c, d) => (k.has(a) || k.has(b) ? 1 : 0) - (k.has(c) || k.has(d) ? 1 : 0)
    const fwd = clamp(axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown') - input.y, -1, 1)
    const side = clamp((k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + input.x, -1, 1)
    const turn = clamp((k.has('ArrowRight') || k.has('KeyE') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyQ') ? 1 : 0) + input.turn, -1, 1)

    if (st.mode === 'walk' && st.seated) {
      if (fwd || side || Math.abs(s.scroll) > 0.5) st.set({ seated: false })
      s.yaw += turn * dt * 1.2
      // once settled, the view drifts slowly up to the stars, unless the visitor looks around
      if (!s.travel) s.sitting += dt
      // (a phone held sideways tilts less, so the moon stays in the picture)
      if (!s.looked) s.pitch = 0.04 + (size.width < size.height ? 0.48 : 0.34) * THREE.MathUtils.smoothstep(s.sitting, 0.8, 8)
    } else if (st.mode === 'walk') {
      if (fwd || side || turn || Math.abs(s.scroll) > 0.5) s.active = performance.now()
      const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 7 : 3.4)
      const forward = fwd * speed - s.scroll * 1.1
      if (fwd || side || Math.abs(s.scroll) > 0.5) { if (st.card) st.set({ card: null }); s.focus = null }
      s.scroll *= Math.exp(-dt * 3)
      s.yaw += turn * dt * 1.7
      const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw)
      let x = s.x + (sy * forward + cy * side * speed * 0.8) * dt
      let z = s.z + (-cy * forward + sy * side * speed * 0.8) * dt
      ;[x, z] = clampWalk(x, z)
      const r = Math.hypot(x, z)
      const moved = Math.abs(x - s.x) + Math.abs(z - s.z) > 1e-4
      s.x = x; s.z = z
      // announce a place when the visitor walks into it
      const bed = bedAt(x, z)
      const here = fieldAt(x, z) || (bed ? GARDENS[bed.index] : null)
      const place = r < 9 ? 'signpost' : here ? here.id : null
      if (place !== st.place) st.set({ place })
      if (moved && place && place !== s.last) {
        s.last = place
        if (place !== 'signpost') st.announce(here.name, here.meaning)
      }
    } else if (st.mode === 'aerial') {
      const m = s.map, pan = m.dist * 0.6 * dt, c = Math.cos(m.az), sn = Math.sin(m.az)
      const f2 = clamp(axis('KeyW', 'ArrowUp', 'KeyS', 'ArrowDown') - input.y, -1, 1)
      const r2 = clamp(axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft') + input.x, -1, 1)
      m.x = clamp(m.x + (sn * f2 + c * r2) * pan, -90, 90)
      m.z = clamp(m.z + (-c * f2 + sn * r2) * pan, -90, 170)
      m.az += clamp((k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0) + input.turn, -1, 1) * dt * 1.4
      m.dist = clamp(m.dist * Math.exp(input.zoom * dt * 1.2), 18, 190)
    }

    if (s.travel) {
      const tr = s.travel
      // the opening glide waits behind the welcome page until it is tapped
      if (st.entered) tr.t = Math.min(1, tr.t + Math.min(dtRaw, 0.25) / tr.dur)
      const e = tr.t * tr.t * (3 - 2 * tr.t)
      // where we are heading: the walking pose, or the map
      pose(s.pos, s.quat)
      camera.position.lerpVectors(tr.from, s.pos, e)
      camera.position.y += Math.sin(Math.PI * e) * Math.min(3.2, tr.from.distanceTo(s.pos) * 0.2)
      camera.quaternion.slerpQuaternions(tr.fromQ, s.quat, e)
      if (tr.t >= 1) {
        s.travel = null
        if (st.mode === 'travel') {
          const g = [...GARDENS, ...FIELDS, ...SPOTS].find((x) => x.id === tr.arrive)
          st.set({ mode: 'walk', place: tr.arrive || 'signpost' })
          if (g) st.announce(g.name, g.meaning)
          else if (tr.arrive) st.announce('Central signpost', 'Choose your next garden')
        }
      }
    } else {
      pose(s.pos, s.quat)
      s.f = THREE.MathUtils.damp(s.f, s.focus && st.mode === 'walk' ? 1 : 0, 4, dt)
      const F = s.focus || s.lastFocus
      if (s.focus) s.lastFocus = s.focus
      if (s.f > 0.001 && F) { s.pos.lerp(F.pos, s.f); s.quat.slerp(F.quat, s.f) }
      camera.position.copy(s.pos)
      camera.quaternion.copy(s.quat)
    }
    const moving = st.mode === 'walk' && !st.seated && performance.now() - s.active < 1100
    if (moving !== st.moving) st.set({ moving })
    windUniforms.uPointerOn.value = THREE.MathUtils.damp(windUniforms.uPointerOn.value, live.time - s.seen < 1.5 ? 1 : 0, 3, dt)
    live.view = { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: s.yaw, pitch: s.pitch, map: { ...s.map } }
  })
  return null
}
