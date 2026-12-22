import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/jetbrains-mono/400.css'
import { DUR, reel, reelTime, reelPose } from './path'
import { updateEditor } from './CodeEditor'
import { setTod, sm } from '../night/tod'
import { CODE, SCENE_H, params } from '../config'

const clock = { start: 0 }

/** reel mode: the page is drawn frame by frame through window.setTime(t) */
export function ReelDriver() {
  const { advance } = useThree()
  useEffect(() => {
    window.setTime = (t) => { reel.t = t; setTod(reelTime(t)); updateOverlay(t); advance(t) }
    window.reelReady = true
    let raf = 0
    if (!params.has('render')) {      // in the browser the reel plays and loops by itself
      clock.start = performance.now()
      const loop = () => { window.setTime(((performance.now() - clock.start) / 1000) % DUR); raf = requestAnimationFrame(loop) }
      raf = requestAnimationFrame(loop)
    }
    return () => { cancelAnimationFrame(raf); delete window.setTime; window.reelReady = false }
  }, [advance])
  return null
}

export function ReelCamera() {
  const look = useRef(new THREE.Vector3())
  useFrame(({ camera, size }) => {
    const fov = size.width < size.height ? 62 : 52
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    reelPose(reel.t, camera.position, look.current)
    camera.lookAt(look.current)
  }, -5)
  return null
}

const TITLE = ['POV', 'she loves flowers…', 'so I coded her a garden', 'that never wilts']
const CREDIT = '@arpita_techai'
const titleAlpha = (t) => sm(0.05, 0.6, t) * (1 - sm(4.6, 5.6, t))

function updateOverlay(t) {
  updateEditor(t)
  const title = document.getElementById('r-title')
  if (title) title.style.opacity = titleAlpha(t)
}

/** records one full loop of the reel, titles included, and downloads it */
function record(onDone) {
  const gl = document.querySelector('canvas')
  const out = document.createElement('canvas')
  out.width = gl.width - (gl.width % 2); out.height = gl.height - (gl.height % 2)
  const g = out.getContext('2d')
  const type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t))
  if (!type || !out.captureStream) return onDone('This browser cannot record video. Try Chrome.')
  const rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: 10_000_000 })
  const chunks = []
  const u = out.width / 720
  let raf = 0
  const draw = () => {
    g.drawImage(gl, 0, 0, out.width, out.height)
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(40,15,0,.6)'; g.shadowBlur = 14 * u
    g.globalAlpha = titleAlpha(reel.t)
    ;[['600 16px Manrope', 130], ['600 48px "Cormorant Garamond"', 190], ['italic 500 30px "Cormorant Garamond"', 232], ['italic 500 30px "Cormorant Garamond"', 266]]
      .forEach(([font, y], i) => { g.font = font.replace(/(\d+)px/, (_, n) => `${n * u}px`); g.fillText(TITLE[i], out.width / 2, y * u) })
    g.globalAlpha = 0.65
    g.font = `600 ${17 * u}px Manrope`
    g.fillText(CREDIT, out.width / 2, out.height - 30 * u)
    g.globalAlpha = 1
    raf = requestAnimationFrame(draw)
  }
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  rec.onstop = () => {
    cancelAnimationFrame(raf)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(chunks, { type }))
    a.download = `dutch_garden_reel.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    onDone('Saved to your downloads')
  }
  clock.start = performance.now()
  draw()
  rec.start()
  setTimeout(() => rec.stop(), DUR * 1000)
}

export function ReelOverlay() {
  const [status, setStatus] = useState('')
  const busy = status === 'Recording 20 seconds…'
  return (
    <>
      <div style={{ position: 'fixed', left: 0, right: 0, top: 0, height: CODE ? SCENE_H : '100%', overflow: 'hidden', pointerEvents: 'none', color: '#fff', textAlign: 'center' }}>
        <div id="r-title" style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '10vh 24px 60px', background: 'linear-gradient(rgba(20,30,50,.6), rgba(20,30,50,.35) 70%, transparent)', textShadow: '0 1px 4px rgba(0,0,0,.6)', opacity: 0 }}>
          <div style={{ font: '600 15px Manrope', letterSpacing: 6, marginBottom: 12 }}>{TITLE[0]}</div>
          <div style={{ font: '600 clamp(30px, 7vw, 50px)/1.05 "Cormorant Garamond"' }}>{TITLE[1]}</div>
          <div style={{ font: 'italic 500 clamp(21px, 4.5vw, 31px)/1.2 "Cormorant Garamond"', marginTop: 10 }}>{TITLE[2]}<br />{TITLE[3]}</div>
        </div>
        <div style={{ position: 'absolute', bottom: CODE ? 22 : 76, left: 0, right: 0, font: '600 16px Manrope', letterSpacing: 1.5, color: 'rgba(255,255,255,.65)', textShadow: '0 1px 6px rgba(0,0,0,.45)' }}>{CREDIT}</div>
      </div>
      {!params.has('render') && !CODE && (
        <div className="reel-bar">
          <a className="pill" href="./">Back to the garden</a>
          <button className="pill" disabled={busy} onClick={() => { setStatus('Recording 20 seconds…'); record(setStatus) }}>{busy ? 'Recording…' : 'Save video'}</button>
          <span role="status">{status}</span>
        </div>
      )}
    </>
  )
}
