// The reasons list and the letter.
import { useEffect } from 'react'
import '@fontsource/great-vibes/400.css'
import { useGarden } from '../store'
import { REASON_PLACES } from './places'
import { WORDS } from './words'

const TOTAL = REASON_PLACES.length

export function ReasonsPanel() {
  const { found, set, travel, openNote, startEnding } = useGarden()
  const all = found.length === TOTAL
  return (
    <div className="panel reasons" role="dialog" aria-label="Reasons I love you">
      <strong>Reasons I love you · {found.length} of {TOTAL}</strong>
      {all && <button className="surprise" onClick={startEnding}>Open your surprise ♥</button>}
      {REASON_PLACES.map((p, i) => (found.includes(i)
        ? <button key={p.id} onClick={() => openNote(i)}><b>♥</b><span>{WORDS.reasons[i]}</span></button>
        : <button key={p.id} className="hidden-one" onClick={() => travel(p.id)}><b>♡</b><span>Hidden in {p.name}. Tap to go there.</span></button>))}
      <button className="closing" onClick={() => set({ reasons: false })}>Close</button>
    </div>
  )
}

export function NoteCard({ index }) {
  const { found, startEnding, ending } = useGarden()
  return (
    <>
      <strong>A reason I love you</strong>
      <em>{REASON_PLACES[index].name} · {found.length} of {TOTAL} found</em>
      <p className="reason">{WORDS.reasons[index]}</p>
      {found.length === TOTAL && !ending && <button className="pill" onClick={startEnding}>Open your surprise ♥</button>}
    </>
  )
}

/** the secret ending: after the lanterns have risen for a while, the letter opens */
export function Letter() {
  const { ending, letter, set } = useGarden()
  useEffect(() => {
    if (!ending) return
    const t = setTimeout(() => set({ letter: true, banner: null, card: null }), 10000)
    return () => clearTimeout(t)
  }, [ending, set])
  useEffect(() => {
    const key = (e) => e.code === 'Escape' && set({ letter: false })
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [set])
  if (!letter) return null
  return (
    <div className="letter" role="dialog" aria-modal="true" aria-label="My letter to you">
      <article>
        <button className="close" onClick={() => set({ letter: false })} aria-label="Close the letter">×</button>
        <h2>For meri jaaann</h2>
        {WORDS.letter.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
        <button className="pill" onClick={() => set({ letter: false })}>Back to the lanterns</button>
      </article>
    </div>
  )
}
