// "Our song", played by Spotify's own player. The recording is not part of this site.
import { useEffect } from 'react'
import { useGarden } from '../store'
import { setAmbience } from '../audio/ambience'

const TRACK = '1cQ3LIkZE68pMSnPhZWXLu'   // The Weeknd, "Earned It"

export default function SongPlayer() {
  const set = useGarden((s) => s.set)
  // birds and crickets make way for the song, and come back when the player is closed
  useEffect(() => {
    if (!useGarden.getState().sound) return
    setAmbience(false)
    return () => { if (useGarden.getState().sound) setAmbience(true) }
  }, [])
  return (
    <div className="panel song" role="dialog" aria-label="Our song">
      <div>
        <strong>Our song ♫</strong>
        <button onClick={() => set({ song: false })} aria-label="Stop and close the song">×</button>
      </div>
      <iframe
        title="Earned It by The Weeknd, on Spotify"
        src={`https://open.spotify.com/embed/track/${TRACK}?theme=0`}
        height="80" loading="lazy"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      />
    </div>
  )
}
