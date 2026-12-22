import { useRef, useState } from 'react'
import { input } from '../store'

export default function Joystick() {
  const [knob, setKnob] = useState([0, 0])
  const id = useRef(null)
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), max = r.width / 2 - 14
    let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2
    const len = Math.hypot(x, y)
    if (len > max) { x *= max / len; y *= max / len }
    input.x = x / max; input.y = y / max
    setKnob([x, y])
  }
  const end = (e) => {
    if (e.pointerId !== id.current) return
    id.current = null
    input.x = input.y = 0
    setKnob([0, 0])
  }
  return (
    <div
      className="joystick" role="application" aria-label="Move joystick"
      onPointerDown={(e) => { if (id.current !== null) return; id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
      onPointerMove={(e) => e.pointerId === id.current && move(e)}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
    >
      <span style={{ transform: `translate(${knob[0]}px, ${knob[1]}px)` }} />
    </div>
  )
}
