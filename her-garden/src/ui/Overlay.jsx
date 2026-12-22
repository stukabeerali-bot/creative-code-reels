import { useRef, useState } from 'react'
import { useValley } from '../store'
import { setAmbience } from '../audio/ambience'

const Icon = {
  soundOn: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" /></svg>,
  soundOff: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" fill="none" /></svg>,
  full: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" /></svg>,
}

function MovePad() {
  const pad = useRef(null)
  const [thumb, setThumb] = useState({ x: 0, y: 0 })
  const update = e => {
    if (!pad.current) return
    const rect = pad.current.getBoundingClientRect()
    const radius = rect.width * 0.34
    let x = (e.clientX - (rect.left + rect.width / 2)) / radius
    let y = (e.clientY - (rect.top + rect.height / 2)) / radius
    const length = Math.hypot(x, y)
    if (length > 1) { x /= length; y /= length }
    useValley.getState().set({ movement: { x, y: -y } })
    setThumb({ x: x * radius * 0.62, y: y * radius * 0.62 })
  }
  const stop = () => {
    useValley.getState().set({ movement: { x: 0, y: 0 } })
    setThumb({ x: 0, y: 0 })
  }
  return <div
    ref={pad}
    className="move-pad"
    aria-label="Touch joystick for garden movement"
    onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); update(e) }}
    onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) update(e) }}
    onPointerUp={stop}
    onPointerCancel={stop}
    onLostPointerCapture={stop}
  >
    <span className="move-north">▲</span><span className="move-south">▼</span>
    <span className="move-east">▶</span><span className="move-west">◀</span>
    <div className="joystick-thumb" style={{ transform: `translate(calc(-50% + ${thumb.x}px), calc(-50% + ${thumb.y}px))` }} />
  </div>
}

function MapControls() {
  const { mapHeight, mapRotation, set } = useValley()
  const changeZoom = amount => set({ mapHeight: Math.max(65, Math.min(300, mapHeight + amount)) })
  return <div className="map-controls">
    <div className="map-control-row">
      <button className="pill map-action" onClick={() => changeZoom(-18)} aria-label="Zoom in">＋</button>
      <button className="pill map-action" onClick={() => changeZoom(18)} aria-label="Zoom out">−</button>
    </div>
    <div className="map-control-row">
      <button className="pill map-action" onClick={() => set({ mapRotation: mapRotation - Math.PI / 12 })} aria-label="Rotate map left">↶</button>
      <button className="pill map-action" onClick={() => set({ mapRotation: mapRotation + Math.PI / 12 })} aria-label="Rotate map right">↷</button>
    </div>
    <button className="pill map-reset" onClick={() => set({
      mapX: 0, mapZ: -24,
      mapHeight: typeof window !== 'undefined' && window.innerWidth < window.innerHeight ? 215 : 165,
      mapRotation: 0,
    })}>Reset aerial view</button>
    <span className="map-help">Drag to pan · Shift + drag to rotate · scroll to zoom</span>
  </div>
}

export default function Overlay() {
  const { started, focus, sound, set, viewMode, selectedRabbit } = useValley()
  const toggleSound = () => { setAmbience(!sound); set({ sound: !sound }) }
  const toggleFull = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
  const toggleView = () => set({
    viewMode: viewMode === 'top' ? 'walk' : 'top',
    focus: null,
    movement: { x: 0, y: 0 },
  })
  const rabbitAction = action => set({ rabbitAction: action, rabbitActionId: Date.now() })

  return <div className="ui">
    <header className="bar">
      <span className="brand">Where flowers dream<small>Wander freely · discover little wonders</small></span>
      <nav>
        <button className="pill" onClick={toggleSound} aria-pressed={sound} title="Nature sounds">
          {sound ? Icon.soundOn : Icon.soundOff}<span>{sound ? 'Sound on' : 'Sound off'}</span>
        </button>
        <button className="pill view-toggle" onClick={toggleView} title="Switch between garden walk and aerial map">
          <span>{viewMode === 'top' ? 'Return to garden' : 'Aerial view'}</span>
        </button>
        <button className="pill icon" onClick={toggleFull} aria-label="Fullscreen" title="Fullscreen">{Icon.full}</button>
      </nav>
    </header>

    <div className={`scroll-hint ${started && !focus ? 'on' : ''}`}>
      {viewMode === 'top'
        ? 'Drag to pan · Shift + drag to rotate · scroll to zoom'
        : 'WASD / arrow keys to move · drag to look · scroll to zoom · tap a flower'}
    </div>

    <MovePad />
    {viewMode === 'top' && <MapControls />}

    <div className={`focus-card ${focus ? 'on' : ''}`}>
      {focus && <>
        <strong>{focus.name}</strong><em>{focus.latin}</em>
        <button className="pill" onClick={() => set({ focus: null })}>Back to exploring</button>
      </>}
    </div>

    {selectedRabbit !== null && <div className="rabbit-card">
      <strong>Little bunny ♡</strong><span>What would you like to do?</span>
      <div>
        <button className="pill" onClick={() => rabbitAction('pet')}>Pet</button>
        <button className="pill" onClick={() => rabbitAction('feed')}>Give carrot 🥕</button>
        <button className="pill" onClick={() => set({ selectedRabbit: null, rabbitAction: null })}>Close</button>
      </div>
    </div>}
  </div>
}
