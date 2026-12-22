import { useRef, useState } from 'react'
import { useValley } from '../store'
import { setAmbience } from '../audio/ambience'
import { GARDEN_DISTRICTS } from '../garden/districts'

const Icon = {
  soundOn: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" /></svg>,
  soundOff: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" fill="none" /></svg>,
  full: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" /></svg>,
  atmosphere: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5" fill="none"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4" fill="none"/></svg>,
  map: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" fill="none"/><path d="M9 3v15m6-12v15" fill="none"/></svg>,
}

function MovePad() {
  const pad = useRef(null)
  const [thumb, setThumb] = useState({ x: 0, y: 0 })

  const update = (event) => {
    if (!pad.current) return
    const rect = pad.current.getBoundingClientRect()
    const radius = rect.width * 0.34
    let x = (event.clientX - (rect.left + rect.width / 2)) / radius
    let y = (event.clientY - (rect.top + rect.height / 2)) / radius
    const length = Math.hypot(x, y)
    if (length > 1) {
      x /= length
      y /= length
    }
    useValley.getState().set({ movement: { x, y: -y } })
    setThumb({ x: x * radius * 0.62, y: y * radius * 0.62 })
  }

  const stop = () => {
    useValley.getState().set({ movement: { x: 0, y: 0 } })
    setThumb({ x: 0, y: 0 })
  }

  return (
    <div
      ref={pad}
      className="move-pad"
      aria-label="Touch joystick for garden movement"
      onPointerDown={(event) => {
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        update(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) update(event)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
    >
      <span className="move-north">▲</span>
      <span className="move-south">▼</span>
      <span className="move-east">▶</span>
      <span className="move-west">◀</span>
      <div className="joystick-thumb" style={{
        transform: `translate(calc(-50% + ${thumb.x}px), calc(-50% + ${thumb.y}px))`,
      }} />
    </div>
  )
}

function MapControls() {
  const { mapHeight, mapRotation, set } = useValley()
  const changeZoom = (amount) => set({ mapHeight: Math.max(65, Math.min(300, mapHeight + amount)) })

  return (
    <div className="map-controls">
      <div className="map-control-row">
        <button className="pill map-action" onClick={() => changeZoom(-18)} aria-label="Zoom in">＋</button>
        <button className="pill map-action" onClick={() => changeZoom(18)} aria-label="Zoom out">−</button>
        <button className="pill map-action" onClick={() => set({ mapRotation: mapRotation - Math.PI / 12 })} aria-label="Rotate map left">↶</button>
        <button className="pill map-action" onClick={() => set({ mapRotation: mapRotation + Math.PI / 12 })} aria-label="Rotate map right">↷</button>
      </div>
      <button className="pill map-reset" onClick={() => set({
        mapX: 0, mapZ: -55, mapHeight: 260, mapRotation: 0,
      })}>Reset aerial view</button>
      <span className="map-help">Drag to pan · Shift + drag to rotate · scroll to zoom</span>
    </div>
  )
}

export default function Overlay() {
  const { started, focus, sound, set, viewMode, selectedRabbit, selectedGarden, atmosphereMode } = useValley()

  const toggleSound = () => {
    setAmbience(!sound)
    set({ sound: !sound })
  }
  const toggleFull = () => (
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen?.()
  )
  const cycleAtmosphere = () => {
    const next = atmosphereMode === 'day' ? 'sunset' : atmosphereMode === 'sunset' ? 'night' : 'day'
    set({ atmosphereMode: next })
  }
  const atmosphereLabel = atmosphereMode === 'day' ? 'Daylight' : atmosphereMode === 'sunset' ? 'Sunset' : 'Night'
  const toggleView = () => set({
    viewMode: viewMode === 'top' ? 'walk' : 'top',
    focus: null,
    selectedRabbit: null,
    rabbitAction: null,
    movement: { x: 0, y: 0 },
  })
  const activeGarden = GARDEN_DISTRICTS.find((garden) => garden.key === selectedGarden)
  const returnToSignpost = () => set({
    teleportTarget: { x: 0, z: 20, yaw: 0, zoom: 9, pitch: 0.18, gardenKey: null },
    selectedGarden: null,
    viewMode: 'walk',
    focus: null,
  })
  const rabbitAction = (action) => {
    const current = useValley.getState()
    set({ rabbitAction: action, rabbitActionId: current.rabbitActionId + 1 })
  }

  return (
    <div className="ui">
      <header className="bar">
        <span className="brand">
          Where flowers dream
          <small>Six flower worlds · one lovely place to wander</small>
        </span>
        <nav>
          <button className="pill header-button atmosphere-button" onClick={cycleAtmosphere} aria-label={`Change atmosphere · currently ${atmosphereLabel}`} title="Cycle daylight, sunset and night">
            {Icon.atmosphere}
            <span className="button-label">{atmosphereLabel}</span>
          </button>
          <button className="pill header-button" onClick={toggleSound} aria-pressed={sound} title="Nature sounds" aria-label={sound ? 'Turn sound off' : 'Turn sound on'}>
            {sound ? Icon.soundOn : Icon.soundOff}
            <span className="button-label">{sound ? 'Sound on' : 'Sound off'}</span>
          </button>
          <button className="pill header-button view-toggle" onClick={toggleView} title="Switch between garden walk and aerial map" aria-label={viewMode === 'top' ? 'Return to garden walk' : 'Open aerial map'}>
            {Icon.map}
            <span className="button-label">{viewMode === 'top' ? 'Garden walk' : 'Aerial map'}</span>
          </button>
          <button className="pill icon header-button" onClick={toggleFull} aria-label="Fullscreen" title="Fullscreen">
            {Icon.full}
          </button>
        </nav>
      </header>

      {started && !focus && selectedRabbit === null && !selectedGarden && (
        <div className="scroll-hint">
          {viewMode === 'top'
            ? 'Drag to pan · Shift + drag to rotate · scroll to zoom'
            : 'WASD / arrows / scroll to walk · drag to look · tap flowers · click sign arrows to visit fields'}
        </div>
      )}

      {activeGarden && (
        <div className="garden-arrival" role="status" aria-live="polite">
          <span>Now exploring · {activeGarden.title}</span>
          <button className="pill" onClick={returnToSignpost}>Back to signpost</button>
        </div>
      )}

      <MovePad />
      {viewMode === 'top' && <MapControls />}

      {focus && (
        <div className="focus-card">
          <strong>{focus.name}</strong>
          <em>{focus.latin}</em>
          <button className="pill" onClick={() => set({ focus: null })}>Back to exploring</button>
        </div>
      )}

      {selectedRabbit !== null && (
        <div className="rabbit-card">
          <strong>Little bunny ♡</strong>
          <span>What would you like to do?</span>
          <div className="rabbit-actions">
            <button className="pill" onClick={() => rabbitAction('pet')}>Pet</button>
            <button className="pill" onClick={() => rabbitAction('feed')}>Give carrot 🥕</button>
            <button className="pill" onClick={() => set({ selectedRabbit: null, rabbitAction: null })}>Close</button>
          </div>
        </div>
      )}
    </div>
  )
}
