import { useEffect, useState } from 'react'
import { useGarden, input, TIMES } from '../store'
import { GARDENS, BLOOMS, FIELDS, SPOTS, KINDS } from '../world/layout'
import { MAX_STEMS } from '../love/posy'
import { setAmbience, setVolume } from '../audio/ambience'
import { COARSE } from '../config'
import Joystick from './Joystick'
import { ReasonsPanel, NoteCard, Letter } from '../love/LoveUI'
import SongPlayer from '../love/SongPlayer'
import Bouquet from '../love/Bouquet'
import Welcome from './Welcome'

const svg = (d) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
const Icon = {
  day: svg('M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'),
  sunset: svg('M3 17h18M7 17a5 5 0 0 1 10 0M12 7v3M5 11l1.5 1.5M19 11l-1.5 1.5M6 21h12'),
  night: svg('M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'),
  soundOn: svg('M4 9v6h4l5 4V5L8 9H4zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12'),
  soundOff: svg('M4 9v6h4l5 4V5L8 9H4zM17 9.5l5 5M22 9.5l-5 5'),
  map: svg('M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14'),
  full: svg('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'),
}
const NAMES = { day: 'Day', sunset: 'Sunset', night: 'Night' }

const hold = (key, value) => ({
  onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); input[key] = value },
  onPointerUp: () => (input[key] = 0),
  onPointerCancel: () => (input[key] = 0),
  onLostPointerCapture: () => (input[key] = 0),
  // keyboard users get one small step per press
  onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (input[key] = value),
  onKeyUp: () => (input[key] = 0),
})

export default function Overlay() {
  const { time, mode, place, banner, card, menu, soundPanel, sound, volume, ready, set, travel, toggleAerial, reasons, found, love, letter, song, entered, seated, moving, bouquet, addBloom } = useGarden()
  const [hint, setHint] = useState(true)
  const aerial = mode === 'aerial'

  useEffect(() => {
    if (!banner) return
    const t = setTimeout(() => set({ banner: null }), 3600)
    return () => clearTimeout(t)
  }, [banner, set])
  useEffect(() => {
    if (!ready || !entered) return
    const t = setTimeout(() => setHint(false), 14000)
    return () => clearTimeout(t)
  }, [ready, entered])

  // once the garden has arrived on screen, say what is hidden in it
  useEffect(() => {
    if (!ready || !entered || found.length) return
    const t = setTimeout(() => useGarden.getState().announce('12 reasons are hidden here', 'Tap the floating hearts to read them'), 6500)
    return () => clearTimeout(t)
  }, [ready, entered])

  const toggleSound = () => { setAmbience(!sound); set({ sound: !sound }) }
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())
  const garden = card?.kind === 'flower' ? BLOOMS[card.garden] : null
  const kind = garden ? KINDS.findIndex((k) => k.cell === garden.cell) : -1
  const inside = bouquet.filter((k) => k === kind).length
  const openBouquet = () => set({ bouquetOpen: true, menu: false, soundPanel: false, card: null, reasons: false })

  return (
    <div className={`ui ${card ? 'has-card' : ''} ${menu ? 'has-menu' : ''} ${reasons ? 'has-reasons' : ''} ${song ? 'has-song' : ''} ${entered ? '' : 'waiting'} ${seated ? 'seated' : ''} ${moving ? 'moving' : ''}`}>
      <Welcome />
      <div className={`loader ${ready ? 'done' : ''}`} role="status"><span>Planting the tulips…</span></div>

      <header className="topbar">
        <span className="brand">The Enchanted Dutch Garden<small>Six gardens, one signpost</small></span>
        <nav aria-label="Garden controls">
          <div className="seg" role="group" aria-label="Time of day">
            {TIMES.map((t) => (
              <button key={t} aria-pressed={time === t} onClick={() => set({ time: t })} title={NAMES[t]}>{Icon[t]}<span>{NAMES[t]}</span></button>
            ))}
          </div>
          <button className="pill icon" onClick={() => set({ soundPanel: !soundPanel, menu: false })} aria-label="Sound" aria-expanded={soundPanel} title="Sound">{sound ? Icon.soundOn : Icon.soundOff}</button>
          <button className="pill icon" onClick={toggleAerial} aria-label="Aerial map" aria-pressed={aerial} title="Aerial map (M)">{Icon.map}</button>
          {document.fullscreenEnabled && <button className="pill icon" onClick={toggleFull} aria-label="Fullscreen" title="Fullscreen">{Icon.full}</button>}
        </nav>
        {soundPanel && (
          <div className="panel sound">
            <button className="pill" onClick={toggleSound} aria-pressed={sound}>{sound ? 'Nature sounds: on' : 'Nature sounds: off'}</button>
            <label>Volume
              <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => { const v = Number(e.target.value); setVolume(v); set({ volume: v }) }} />
            </label>
            <small>Birds by day, crickets by night.</small>
          </div>
        )}
      </header>

      <div className={`banner ${banner ? 'on' : ''}`} role="status">
        {banner && <><strong>{banner.title}</strong><em>{banner.subtitle}</em></>}
      </div>

      {hint && ready && entered && !seated && !card && !menu && !banner && !soundPanel && (
        <p className="hint">{aerial ? 'Drag to pan · pinch or scroll to zoom · tap a garden' : COARSE ? 'Joystick to walk · swipe to look · tap flowers and rabbits' : 'WASD to walk · drag to look · scroll to stroll · click flowers and rabbits'}</p>
      )}

      {song && <SongPlayer />}

      {card && (
        <div className="card" role="dialog" aria-label={garden ? garden.name : card.title}>
          <button className="close" onClick={() => set({ card: null })} aria-label="Close">×</button>
          {card.kind === 'note' ? <NoteCard index={card.index} /> : card.kind === 'bench' ? <><strong>Our bench</strong><p className="reason">Come and sit here after dark, and look at the stars.</p><button className="pill" onClick={() => set({ time: 'night', seated: true, card: null })}>Make it night and sit</button></> : card.kind === 'wish' ? <><strong>{card.title}</strong><p className="reason">{card.text}</p></> : garden ? (
            <>
              <strong>{garden.name.replace(' Garden', '')}</strong>
              <em>{garden.latin} · {garden.meaning}</em>
              <p>{garden.facts[card.fact]}</p>
              <div className="actions">
                <button className="pill pick" onClick={() => addBloom(kind)} disabled={bouquet.length >= MAX_STEMS}>
                  {bouquet.length >= MAX_STEMS ? 'Bouquet is full' : inside ? `Add another (${inside} in)` : 'Add to my bouquet'}
                </button>
                {bouquet.length > 0 && <button className="pill picked" onClick={openBouquet}>See bouquet</button>}
                <button className="pill" onClick={() => set({ card: { ...card, fact: (card.fact + 1) % garden.facts.length } })}>Tell me more</button>
              </div>
            </>
          ) : (
            <><strong>{card.title}</strong><p>{card.title} {card.text}</p></>
          )}
        </div>
      )}

      {menu && (
        <div className="panel gardens" role="menu">
          {GARDENS.map((g) => (
            <button key={g.id} role="menuitem" className={place === g.id ? 'here' : ''} onClick={() => travel(g.id)}>
              <i style={{ background: g.color }} />{g.name}
            </button>
          ))}
          <div className="mills" role="group" aria-label="Windmill flower fields">
            <span>Windmill fields</span>
            {FIELDS.map((f) => (
              <button key={f.id} role="menuitem" className={place === f.id ? 'here' : ''} onClick={() => travel(f.id)} aria-label={f.name} title={f.name}>{f.short}</button>
            ))}
          </div>
          <div className="mills" role="group" aria-label="Special places">
            {SPOTS.map((p) => <button key={p.id} role="menuitem" onClick={() => travel(p.id)}>{p.name}</button>)}
            <button role="menuitem" onClick={openBouquet}>Make a bouquet</button>
          </div>
          <a href="?reel">Watch the 20 second reel</a>
        </div>
      )}

      {reasons && <ReasonsPanel />}
      {aerial && !menu && !reasons && !card && (
        <button className="pill maplove" onClick={() => set({ love: !love })}>{love ? 'Show the gardens' : 'Read the roses ♥'}</button>
      )}
      <Letter />
      <Bouquet />
      {seated && !card && (
        <div className="sitting">
          <p>Just us and the stars ♥</p>
          <button className="pill" onClick={() => set({ seated: false })}>Stand up</button>
        </div>
      )}

      {COARSE && !aerial && !letter && !seated && <Joystick />}
      {aerial && (
        <div className="mapkeys" role="group" aria-label="Map controls">
          <button className="pill icon" {...hold('turn', -1)} aria-label="Rotate left">⟲</button>
          <button className="pill icon" {...hold('turn', 1)} aria-label="Rotate right">⟳</button>
          <button className="pill icon" {...hold('zoom', -1)} aria-label="Zoom in">+</button>
          <button className="pill icon" {...hold('zoom', 1)} aria-label="Zoom out">−</button>
        </div>
      )}

      <div className="dock">
        <button className="pill" onClick={() => set({ menu: !menu, soundPanel: false, card: null, reasons: false })} aria-expanded={menu}>Gardens</button>
        <button className="pill hearts" onClick={() => set({ reasons: !reasons, menu: false, soundPanel: false, card: null })} aria-expanded={reasons} aria-label={`Reasons I love you, ${found.length} of 12 found`}>♥ {found.length}/12</button>
        <button className="pill posy" onClick={openBouquet} aria-label={`My bouquet, ${bouquet.length} flowers`} title="My bouquet">💐{bouquet.length > 0 && ` ${bouquet.length}`}</button>
        <button className="pill song-toggle" onClick={() => set({ song: !song })} aria-pressed={song} aria-label="Our song" title="Our song">♫<span className="long"> Our song</span></button>
        {aerial
          ? <button className="pill" onClick={toggleAerial}><span className="long">Back to walking</span><span className="short">Walk</span></button>
          : <button className="pill" onClick={() => travel('signpost')} disabled={place === 'signpost' || mode === 'travel'}><span className="long">Return to signpost</span><span className="short">Signpost</span></button>}
      </div>
    </div>
  )
}
