import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { heightAt } from '../world/terrain'
import { useValley, live } from '../store'
import { SPECIES } from '../flowers/geometry'
import { GARDEN_DISTRICTS, districtCameraTarget, signboardTargets } from '../garden/districts'

const damp = THREE.MathUtils.damp
const clamp = THREE.MathUtils.clamp

const CAPTURE_MODE = new URLSearchParams(window.location.search).get('capture') === '1'
const START_AT_SIGNPOST = new URLSearchParams(window.location.search).get('spawn') === 'signpost'
const START_POSE = START_AT_SIGNPOST
  ? { x: 0, z: 20, yaw: 0, pitch: 0.18, zoom: 9, gardenKey: null }
  : districtCameraTarget(GARDEN_DISTRICTS.find((garden) => garden.key === 'redRose') || GARDEN_DISTRICTS[0])

export default function CameraDirector() {
  const { camera, gl } = useThree()
  const focus = useValley(s => s.focus)
  const viewMode = useValley(s => s.viewMode)
  const teleportTarget = useValley(s => s.teleportTarget)
  const focusTween = useRef()
  const state = useMemo(() => ({
    x: START_POSE.x, z: START_POSE.z,
    yaw: START_POSE.yaw, yawTarget: START_POSE.yaw,
    pitch: START_POSE.pitch, pitchTarget: START_POSE.pitch,
    zoom: START_POSE.zoom, zoomTarget: START_POSE.zoom, intro: 1, drag: null, keys: {},
    focusBlend: 0, focusTarget: 0, teleportMotion: null, wheelWalk: 0,
    position: new THREE.Vector3(), look: new THREE.Vector3(),
    focusPosition: new THREE.Vector3(), focusLook: new THREE.Vector3(),
    ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), point: new THREE.Vector3(),
  }), [])

  useEffect(() => {
    // The camera controller mounts outside the asset-loading Suspense boundary.
    // Start at the central signpost and make the controls available immediately.
    const ground = heightAt(state.x, state.z)
    const forwardX = -Math.sin(state.yaw)
    const forwardZ = -Math.cos(state.yaw)
    const eye = ground + 1.78
    camera.up.set(0, 1, 0)
    camera.position.set(state.x - forwardX * state.zoom, eye + Math.sin(state.pitch) * state.zoom, state.z - forwardZ * state.zoom)
    camera.lookAt(state.x + forwardX * 7, eye - 0.25, state.z + forwardZ * 7)
    state.position.copy(camera.position)
    state.look.set(state.x + forwardX * 7, eye - 0.25, state.z + forwardZ * 7)
    useValley.getState().set({ started: true, selectedGarden: null })
  }, [camera])

  useEffect(() => {
    focusTween.current?.kill()
    if (focus) {
      const p = focus.position
      const dx = state.x - p.x, dz = state.z - p.z
      const length = Math.hypot(dx, dz) || 1
      state.focusLook.set(p.x, p.y + 0.06, p.z)
      state.focusPosition.set(p.x + dx / length * 1.15, p.y + 0.65, p.z + dz / length * 1.15)
      focusTween.current = gsap.to(state, { focusTarget: 1, duration: 0.9, ease: 'power2.inOut' })
    } else {
      focusTween.current = gsap.to(state, { focusTarget: 0, duration: 0.7, ease: 'power2.inOut' })
    }
  }, [focus])

  useEffect(() => {
    const el = gl.domElement
    const onDown = e => {
      const mode = useValley.getState().viewMode
      if (mode === 'top') {
        state.drag = {
          mode: e.button === 2 || e.shiftKey ? 'map-rotate' : 'map-pan',
          x: e.clientX, y: e.clientY,
          mapX: useValley.getState().mapX,
          mapZ: useValley.getState().mapZ,
          rotation: useValley.getState().mapRotation,
        }
      } else {
        state.drag = { mode: 'look', x: e.clientX, y: e.clientY, yaw: state.yawTarget, pitch: state.pitchTarget }
      }
    }

    const onMove = e => {
      const drag = state.drag
      if (!drag) {
        if (useValley.getState().viewMode === 'walk') {
          const rect = el.getBoundingClientRect()
          state.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
          state.ray.setFromCamera(state.ndc, camera)
          const overBoard = state.ray.intersectObjects([...signboardTargets], true)
            .some((hit) => hit.object.userData?.gardenKey)
          document.body.style.cursor = overBoard ? 'pointer' : ''
        } else {
          document.body.style.cursor = ''
        }
        return
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      if (drag.mode === 'look') {
        state.yawTarget = drag.yaw - dx * 0.004
        state.pitchTarget = clamp(drag.pitch - dy * 0.003, -0.18, 0.68)
      } else if (drag.mode === 'map-rotate') {
        useValley.getState().set({ mapRotation: drag.rotation + dx * 0.006 })
      } else {
        const values = useValley.getState()
        const scale = 2 * values.mapHeight * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.max(1, el.clientHeight)
        const c = Math.cos(values.mapRotation), s = Math.sin(values.mapRotation)
        const rightX = c, rightZ = s
        const upX = s, upZ = -c
        useValley.getState().set({
          mapX: drag.mapX - rightX * dx * scale + upX * dy * scale,
          mapZ: drag.mapZ - rightZ * dx * scale + upZ * dy * scale,
        })
      }
    }

    const nearestFlower = e => {
      const rect = el.getBoundingClientRect()
      state.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      state.ray.setFromCamera(state.ndc, camera)
      let nearest = null, nearestDistance = Infinity
      for (const h of live.flowerHeads) {
        if (!Number.isFinite(h.x) || !Number.isFinite(h.y) || !Number.isFinite(h.z)) continue
        state.point.set(h.x - camera.position.x, h.y - camera.position.y, h.z - camera.position.z)
        const along = state.point.dot(state.ray.ray.direction)
        if (along < 0.3 || along > 26) continue
        const perpendicular = Math.sqrt(Math.max(0, state.point.lengthSq() - along * along))
        const tolerance = 0.1 + 0.12 * (h.s || 1) + along * 0.003
        if (perpendicular < tolerance && along < nearestDistance) {
          nearest = h
          nearestDistance = along
        }
      }
      return nearest
    }

    const onUp = e => {
      const drag = state.drag
      if (!drag) return
      const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y)
      state.drag = null
      if (drag.mode !== 'look' || moved > 7 || useValley.getState().viewMode !== 'walk') return

      // Resolve destination boards through the same camera ray used for flower picking.
      // This native raycast remains reliable even when a browser misses a 3D pointer event.
      const rect = el.getBoundingClientRect()
      state.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      state.ray.setFromCamera(state.ndc, camera)
      const boardHit = state.ray.intersectObjects([...signboardTargets], true)
        .find((hit) => hit.object.userData?.gardenKey)
      if (boardHit) {
        const district = GARDEN_DISTRICTS.find((garden) => garden.key === boardHit.object.userData.gardenKey)
        if (district) {
          if (new URLSearchParams(window.location.search).get('capture') === '1') window.__GARDEN_SIGN_CLICK__ = district.key
          const target = districtCameraTarget(district)
          useValley.getState().set({
            teleportTarget: target,
            // Show the destination immediately; the camera continues its smooth
            // arrival animation while the destination banner is already visible.
            viewMode: 'walk',
            focus: null,
            selectedRabbit: null,
            rabbitAction: null,
            movement: { x: 0, y: 0 },
          })
          if (CAPTURE_MODE) {
            window.__GARDEN_CAMERA_DEBUG__ = {
              ...(window.__GARDEN_CAMERA_DEBUG__ || {}),
              stage: 'destination-queued',
              queuedGarden: district.key,
              queuedTarget: { x: target.x, z: target.z, yaw: target.yaw, zoom: target.zoom },
              teleportStateAfterSet: useValley.getState().teleportTarget?.gardenKey ?? null,
              queuedAt: performance.now(),
            }
          }
          return
        }
      }
      if (useValley.getState().teleportTarget) return
      const flower = nearestFlower(e)
      if (flower) {
        const species = SPECIES[flower.type]
        if (species) useValley.getState().set({
          focus: { name: species.name, latin: species.latin, position: { x: flower.x, y: flower.y, z: flower.z } },
          selectedRabbit: null,
        })
      } else if (useValley.getState().focus) {
        useValley.getState().set({ focus: null })
      }
    }

    const onWheel = e => {
      if (useValley.getState().viewMode === 'top') {
        const mapHeight = clamp(useValley.getState().mapHeight + e.deltaY * 0.16, 65, 300)
        useValley.getState().set({ mapHeight })
      } else {
        state.wheelWalk = clamp(state.wheelWalk - e.deltaY / 120 * 0.7, -1, 1)
      }
    }
    const onContextMenu = e => e.preventDefault()
    const onLeave = () => { document.body.style.cursor = '' }
    const onKeyDown = e => {
      const key = e.key.toLowerCase()
      state.keys[key] = true
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault()
      if (key === 'escape') useValley.getState().set({ focus: null, selectedRabbit: null })
    }
    const onKeyUp = e => { state.keys[e.key.toLowerCase()] = false }
    const clearInput = () => {
      state.keys = {}
      useValley.getState().set({ movement: { x: 0, y: 0 } })
    }
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('wheel', onWheel, { passive: true })
    el.addEventListener('contextmenu', onContextMenu)
    el.addEventListener('pointerleave', onLeave)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearInput)
    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('contextmenu', onContextMenu)
      el.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearInput)
    }
  }, [camera, gl])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const values = useValley.getState()
    const keys = state.keys
    const move = values.movement || { x: 0, y: 0 }

    if (CAPTURE_MODE) {
      const debug = window.__GARDEN_CAMERA_DEBUG__ || {}
      window.__GARDEN_CAMERA_DEBUG__ = {
        ...debug,
        frameCount: (debug.frameCount || 0) + 1,
        lastFrameAt: performance.now(),
        lastDelta: dtRaw,
        storedTarget: values.teleportTarget?.gardenKey ?? null,
        selectedGarden: values.selectedGarden,
        motionGarden: state.teleportMotion?.target?.gardenKey ?? null,
        motionElapsed: state.teleportMotion ? (performance.now() - state.teleportMotion.startedAt) / 1000 : null,
        actor: { x: state.x, z: state.z, yaw: state.yaw, viewMode: values.viewMode },
        map: { x: values.mapX, z: values.mapZ, height: values.mapHeight, rotation: values.mapRotation },
        camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      }
    }

    // Drive destination travel in the same frame loop as the camera itself.
    // This guarantees the arrival state completes even when GSAP's ticker is throttled.
    if (values.teleportTarget && state.teleportMotion?.target !== values.teleportTarget) {
      const target = values.teleportTarget
      const yawDelta = ((target.yaw - state.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI
      state.teleportMotion = {
        target,
        from: {
          x: state.x,
          z: state.z,
          yaw: state.yaw,
          pitch: state.pitch,
          zoom: state.zoom,
        },
        to: {
          x: target.x,
          z: target.z,
          yaw: state.yaw + yawDelta,
          pitch: target.pitch ?? 0.12,
          zoom: target.zoom ?? 8,
        },
        startedAt: performance.now(),
      }
      state.drag = null
      state.keys = {}
      if (CAPTURE_MODE) {
        window.__GARDEN_CAMERA_DEBUG__ = {
          ...(window.__GARDEN_CAMERA_DEBUG__ || {}),
          stage: 'motion-started',
          motionGarden: target.gardenKey ?? null,
          motionStartedAt: performance.now(),
          from: { ...state.teleportMotion.from },
          to: { ...state.teleportMotion.to },
        }
      }
    }

    if (state.teleportMotion) {
      const motion = state.teleportMotion
      const motionElapsed = (performance.now() - motion.startedAt) / 1000
      const progress = clamp(motionElapsed / 1.6, 0, 1)
      const eased = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2
      const lerp = (a, b) => a + (b - a) * eased
      state.x = lerp(motion.from.x, motion.to.x)
      state.z = lerp(motion.from.z, motion.to.z)
      state.yaw = lerp(motion.from.yaw, motion.to.yaw)
      state.yawTarget = state.yaw
      state.pitch = lerp(motion.from.pitch, motion.to.pitch)
      state.pitchTarget = state.pitch
      state.zoom = lerp(motion.from.zoom, motion.to.zoom)
      state.zoomTarget = state.zoom

      const ground = heightAt(state.x, state.z)
      const forwardX = -Math.sin(state.yaw), forwardZ = -Math.cos(state.yaw)
      const eye = ground + 1.78
      camera.up.set(0, 1, 0)
      state.position.set(
        state.x - forwardX * state.zoom,
        eye + Math.sin(state.pitch) * state.zoom,
        state.z - forwardZ * state.zoom,
      )
      state.look.set(state.x + forwardX * 7, eye - 0.25, state.z + forwardZ * 7)
      camera.position.copy(state.position)
      camera.lookAt(state.look)

      if (CAPTURE_MODE) {
        window.__GARDEN_CAMERA_DEBUG__ = {
          ...(window.__GARDEN_CAMERA_DEBUG__ || {}),
          stage: progress >= 1 ? 'motion-complete' : 'motion-running',
          motionProgress: progress,
          motionElapsed,
          selectedGardenBeforeSet: useValley.getState().selectedGarden,
          camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        }
      }
      if (progress >= 1) {
        state.teleportMotion = null
        useValley.getState().set({
          teleportTarget: null,
          selectedGarden: motion.target.gardenKey ?? null,
        })
        if (CAPTURE_MODE) {
          window.__GARDEN_CAMERA_DEBUG__ = {
            ...(window.__GARDEN_CAMERA_DEBUG__ || {}),
            stage: 'motion-complete',
            completedGarden: motion.target.gardenKey ?? null,
            completedAt: performance.now(),
            selectedGardenAfterSet: useValley.getState().selectedGarden,
          }
        }
      }
      return
    }
    const horizontal = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + move.x
    const forward = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + move.y + state.wheelWalk
    state.wheelWalk = damp(state.wheelWalk, 0, 5, dt)

    if (values.viewMode === 'top') {
      const speed = Math.max(5, values.mapHeight * 0.085) * dt
      const c = Math.cos(values.mapRotation), s = Math.sin(values.mapRotation)
      const rightX = c, rightZ = s, upX = s, upZ = -c
      const mapX = values.mapX + (rightX * horizontal + upX * forward) * speed
      const mapZ = values.mapZ + (rightZ * horizontal + upZ * forward) * speed
      if (Math.abs(horizontal) + Math.abs(forward) > 0.001) useValley.getState().set({ mapX, mapZ })
      const targetY = heightAt(values.mapX, values.mapZ)
      camera.up.set(upX, 0, upZ)
      camera.position.set(values.mapX, targetY + values.mapHeight, values.mapZ)
      camera.lookAt(values.mapX, targetY, values.mapZ)
      return
    }

    camera.up.set(0, 1, 0)
    if (Math.abs(horizontal) + Math.abs(forward) > 0.001 && !values.focus) {
      const speed = 5.8 * dt / Math.max(1, Math.hypot(horizontal, forward))
      const forwardX = -Math.sin(state.yaw), forwardZ = -Math.cos(state.yaw)
      const rightX = Math.cos(state.yaw), rightZ = -Math.sin(state.yaw)
      state.x += (rightX * horizontal + forwardX * forward) * speed
      state.z += (rightZ * horizontal + forwardZ * forward) * speed
      state.x = clamp(state.x, -76, 76)
      state.z = clamp(state.z, -158, 58)
    }

    state.yaw = damp(state.yaw, state.yawTarget, 7, dt)
    state.pitch = damp(state.pitch, state.pitchTarget, 7, dt)
    state.zoom = damp(state.zoom, state.zoomTarget, 5, dt)
    state.focusBlend = damp(state.focusBlend, state.focusTarget, 5, dt)

    const ground = heightAt(state.x, state.z)
    const forwardX = -Math.sin(state.yaw), forwardZ = -Math.cos(state.yaw)
    const eye = ground + 1.78
    state.position.set(state.x - forwardX * state.zoom, eye + Math.sin(state.pitch) * state.zoom, state.z - forwardZ * state.zoom)
    state.look.set(state.x + forwardX * 7, eye - 0.25, state.z + forwardZ * 7)

    if (state.focusBlend > 0) {
      state.position.lerp(state.focusPosition, state.focusBlend)
      state.look.lerp(state.focusLook, state.focusBlend)
    }
    if (state.intro < 1) {
      const start = new THREE.Vector3(0, 38, 62)
      const startLook = new THREE.Vector3(0, 0.5, -18)
      state.position.lerpVectors(start, state.position, state.intro)
      state.look.lerpVectors(startLook, state.look, state.intro)
    }
    camera.position.copy(state.position)
    camera.lookAt(state.look)

  })

  return null
}
