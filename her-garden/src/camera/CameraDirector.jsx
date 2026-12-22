import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { heightAt, PATH } from '../world/terrain'
import { useValley, live } from '../store'
import { windUniforms } from '../shaders/wind'
import { SPECIES } from '../flowers/geometry'

const damp = THREE.MathUtils.damp

// Open-world camera: WASD/arrow keys or the on-screen joystick move freely.
// Drag to look around; scroll/pinch-style wheel to zoom. The map button toggles an aerial view.
export default function CameraDirector() {
  const { camera, gl } = useThree()
  const focus = useValley(s => s.focus)
  const movement = useValley(s => s.movement)
  const viewMode = useValley(s => s.viewMode)
  const state = useMemo(() => ({
    x: 0, z: 20, yaw: 0, pitch: -0.08, yawTarget: 0, pitchTarget: -0.08,
    zoom: 8, zoomTarget: 8, intro: 0, drag: null, keys: {},
    focusBlend: 0, focusTarget: 0,
    position: new THREE.Vector3(), look: new THREE.Vector3(),
    focusPosition: new THREE.Vector3(), focusLook: new THREE.Vector3(),
    topY: 34,
  }), [])
  const tmp = useMemo(() => ({ ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), a: new THREE.Vector3(), b: new THREE.Vector3() }), [])
  const focusTween = useRef()

  useEffect(() => {
    const tw = gsap.to(state, { intro: 1, duration: 5, ease: 'power2.inOut', delay: 0.25,
      onComplete: () => useValley.getState().set({ started: true }) })
    return () => tw.kill()
  }, [])

  useEffect(() => {
    focusTween.current?.kill()
    if (focus) {
      state.focusLook.set(focus.position.x, focus.position.y, focus.position.z)
      state.focusPosition.set(focus.position.x + 0.9, focus.position.y + 0.55, focus.position.z + 1.2)
      focusTween.current = gsap.to(state, { focusTarget: 1, duration: 0.8 })
    } else focusTween.current = gsap.to(state, { focusTarget: 0, duration: 0.7 })
  }, [focus])

  useEffect(() => {
    const el = gl.domElement
    const onDown = e => { state.drag = { x:e.clientX, y:e.clientY, yaw:state.yawTarget, pitch:state.pitchTarget }; el.setPointerCapture?.(e.pointerId) }
    const onMove = e => {
      if (!state.drag) return
      state.yawTarget = state.drag.yaw - (e.clientX-state.drag.x)*0.004
      state.pitchTarget = THREE.MathUtils.clamp(state.drag.pitch - (e.clientY-state.drag.y)*0.003, -0.75, 0.45)
    }
    const onUp = e => {
      const moved = state.drag && Math.hypot(e.clientX-state.drag.x,e.clientY-state.drag.y)>6
      state.drag = null
      if (moved) return
      const r=el.getBoundingClientRect()
      tmp.ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1)
      tmp.ray.setFromCamera(tmp.ndc,camera)
      let best=null,bd=1e9
      for(const h of live.flowerHeads){
        tmp.a.set(h.x-camera.position.x,h.y-camera.position.y,h.z-camera.position.z)
        const along=tmp.a.dot(tmp.ray.ray.direction)
        if(along<0.3||along>24) continue
        const perp=Math.sqrt(Math.max(0,tmp.a.lengthSq()-along*along))
        if(perp<0.16+0.08*h.s&&along<bd){best=h;bd=along}
      }
      if(best){
        const sp=SPECIES[best.type]
        if(sp) useValley.getState().set({focus:{name:sp.name,latin:sp.latin,position:{x:best.x,y:best.y,z:best.z}}})
      } else if(useValley.getState().focus) useValley.getState().set({focus:null})
    }
    const onWheel=e=>{state.zoomTarget=THREE.MathUtils.clamp(state.zoomTarget+e.deltaY*0.012,3,24)}
    const onKeyDown=e=>{state.keys[e.key.toLowerCase()]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key==='Escape')useValley.getState().set({focus:null})}
    const onKeyUp=e=>{state.keys[e.key.toLowerCase()]=false}
    el.addEventListener('pointerdown',onDown);el.addEventListener('pointermove',onMove);el.addEventListener('pointerup',onUp);el.addEventListener('pointercancel',onUp);el.addEventListener('wheel',onWheel,{passive:true})
    window.addEventListener('keydown',onKeyDown);window.addEventListener('keyup',onKeyUp)
    return ()=>{el.removeEventListener('pointerdown',onDown);el.removeEventListener('pointermove',onMove);el.removeEventListener('pointerup',onUp);el.removeEventListener('pointercancel',onUp);el.removeEventListener('wheel',onWheel);window.removeEventListener('keydown',onKeyDown);window.removeEventListener('keyup',onKeyUp)}
  },[camera,gl])

  useFrame((_,rawDt)=>{
    const dt=Math.min(rawDt,0.05), k=state.keys
    const mx=(k.d||k.arrowright?1:0)-(k.a||k.arrowleft?1:0)+movement.x
    const mz=(k.s||k.arrowdown?1:0)-(k.w||k.arrowup?1:0)+movement.y
    const len=Math.hypot(mx,mz)
    if(len>0.01&&state.intro>0.98&&!focus){
      const speed=5.2*dt/Math.max(1,len)
      const forwardX=-Math.sin(state.yaw),forwardZ=-Math.cos(state.yaw)
      const rightX=Math.cos(state.yaw),rightZ=-Math.sin(state.yaw)
      state.x+=((rightX*mx)+(forwardX*mz))*speed
      state.z+=((rightZ*mx)+(forwardZ*mz))*speed
      state.x=THREE.MathUtils.clamp(state.x,-55,55)
      state.z=THREE.MathUtils.clamp(state.z,-105,55)
    }
    state.yaw=damp(state.yaw,state.yawTarget,7,dt)
    state.pitch=damp(state.pitch,state.pitchTarget,7,dt)
    state.zoom=damp(state.zoom,state.zoomTarget,5,dt)
    state.focusBlend=damp(state.focusBlend,state.focusTarget,5,dt)
    const ground=heightAt(state.x,state.z)
    const dir=new THREE.Vector3(-Math.sin(state.yaw),0,-Math.cos(state.yaw))
    const eye=ground+1.75
    state.position.set(state.x-dir.x*state.zoom,eye+Math.sin(state.pitch)*state.zoom,state.z-dir.z*state.zoom)
    state.look.set(state.x+dir.x*7,eye+Math.sin(state.pitch)*5,state.z+dir.z*7)
    if(viewMode==='top'){
      state.position.set(state.x,ground+state.topY,state.z+0.01)
      state.look.set(state.x,ground,state.z)
    }
    if(state.focusBlend>0){
      state.position.lerp(state.focusPosition,state.focusBlend)
      state.look.lerp(state.focusLook,state.focusBlend)
    }
    // Ease from the original elevated intro into the playable camera.
    if(state.intro<1){
      const start=new THREE.Vector3(0,42,62), startLook=new THREE.Vector3(0,0,-18)
      state.position.lerpVectors(start,state.position,state.intro)
      state.look.lerpVectors(startLook,state.look,state.intro)
    }
    camera.position.copy(state.position);camera.lookAt(state.look)
    windUniforms.uPointerOn.value=0
  })
  return null
}
