// The soft opening page. A tap lets the glide into the garden begin.
import '@fontsource/great-vibes/400.css'
import { useGarden } from '../store'
import { MESSAGE, REEL } from '../config'

export default function Welcome() {
  const { entered, ready, set } = useGarden()
  if (REEL) return null
  return (
    <button className={`welcome ${entered ? 'gone' : ''}`} onClick={() => set({ entered: true })} disabled={!ready || entered} aria-hidden={entered}>
      <span className="w-name">{MESSAGE}</span>
      <span className="w-heart" aria-hidden="true">♥</span>
      <span className="w-tap">tap to enter</span>
    </button>
  )
}
