import { useValley } from '../store'
import { setAmbience } from '../audio/ambience'

const Icon = {
  soundOn: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" /></svg>,
  soundOff: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9.5l5 5M22 9.5l-5 5" fill="none" /></svg>,
  full: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" /></svg>,
}
function MovePad(){
  const set=useValley(s=>s.set)
  const press=(x,y)=>e=>{e.preventDefault();set({movement:{x,y}})}
  const stop=()=>set({movement:{x:0,y:0}})
  return <div className="move-pad" aria-label="Garden movement controls">
    <button className="move-up" onPointerDown={press(0,-1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>▲</button>
    <button className="move-left" onPointerDown={press(-1,0)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>◀</button>
    <button className="move-down" onPointerDown={press(0,1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>▼</button>
    <button className="move-right" onPointerDown={press(1,0)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}>▶</button>
  </div>
}
export default function Overlay() {
  const { started, scrolled, focus, sound, set, viewMode, selectedRabbit } = useValley()
  const toggleSound=()=>{setAmbience(!sound);set({sound:!sound})}
  const toggleFull=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
  const rabbitAction=action=>set({rabbitAction:action,rabbitActionId:Date.now()})
  return <div className="ui">
    <header className="bar">
      <span className="brand">Where flowers dream<small>Wander freely · discover little wonders</small></span>
      <nav>
        <button className="pill" onClick={toggleSound} aria-pressed={sound} title="Nature sounds">{sound?Icon.soundOn:Icon.soundOff}<span>{sound?'Sound on':'Sound off'}</span></button>
        <button className="pill" onClick={()=>set({viewMode:viewMode==='top'?'walk':'top'})} title="Toggle aerial view"><span>{viewMode==='top'?'Explore':'Aerial view'}</span></button>
        <button className="pill icon" onClick={toggleFull} aria-label="Fullscreen" title="Fullscreen">{Icon.full}</button>
      </nav>
    </header>
    <div className={`scroll-hint ${started&&!focus?'on':''}`}><span>WASD / arrows to move · drag to look · scroll to zoom · tap flowers</span></div>
    <div className="journey" aria-hidden="true"><span style={{transform:`scaleY(${scrolled})`}} /></div>
    <MovePad />
    <div className={`focus-card ${focus?'on':''}`}>
      {focus&&<><strong>{focus.name}</strong><em>{focus.latin}</em><button className="pill" onClick={()=>set({focus:null})}>Back to exploring</button></>}
    </div>
    {selectedRabbit!==null&&<div className="rabbit-card">
      <strong>Little bunny ♡</strong><span>What would you like to do?</span>
      <div><button className="pill" onClick={()=>rabbitAction('pet')}>Pet</button><button className="pill" onClick={()=>rabbitAction('feed')}>Give carrot 🥕</button><button className="pill" onClick={()=>set({selectedRabbit:null,rabbitAction:null})}>Close</button></div>
    </div>}
  </div>
}
