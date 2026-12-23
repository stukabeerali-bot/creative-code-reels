import { create } from 'zustand'

export const TIMES = ['day', 'sunset', 'night']
const start = new URLSearchParams(window.location.search).get('time')

// the reasons she has already found are remembered on her device
const KEY = 'garden-reasons'
function loadFound() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]').filter((i) => Number.isInteger(i) && i >= 0 && i < 12) } catch { return [] }
}

// state shared by the interface and the 3D scene. Per-frame values live in `live`.
export const useGarden = create((set, get) => ({
  time: TIMES.includes(start) ? start : 'day',
  mode: 'walk',          // walk | aerial | travel
  place: 'signpost',     // 'signpost', a garden id, or null while wandering
  banner: null,          // { title, subtitle, id }
  card: null,            // flower or rabbit information card
  menu: false,
  soundPanel: false,
  sound: false,
  volume: 0.7,
  ready: false,
  found: loadFound(),    // indexes of the reasons already read
  reasons: false,        // the list of reasons is open
  letter: false,         // the letter is open
  ending: false,         // lanterns are rising
  love: false,           // the map is looking at the message in roses
  song: false,           // the player for our song is open
  openNote: (i) => {
    const found = get().found.includes(i) ? get().found : [...get().found, i]
    try { localStorage.setItem(KEY, JSON.stringify(found)) } catch { /* private browsing */ }
    set({ found, card: { kind: 'note', index: i }, reasons: false, menu: false, soundPanel: false })
  },
  startEnding: () => {
    set({ ending: true, time: 'night', letter: false, reasons: false })
    get().travel('signpost')
  },
  request: null,         // { to: 'signpost' | garden id, n } consumed by the camera
  set: (p) => set(p),
  travel: (to) => set({ request: { to, n: (get().request?.n || 0) + 1 }, menu: false, reasons: false, card: null, banner: null }),
  toggleAerial: () => set({ mode: get().mode === 'aerial' ? 'walk' : 'aerial', card: null, menu: false, reasons: false, love: false, banner: null }),
  announce: (title, subtitle) => set({ banner: { title, subtitle, id: Math.random() } }),
}))

export const input = { x: 0, y: 0, turn: 0, zoom: 0 }   // held buttons and the touch joystick
export const live = {
  time: 0,
  flowerHeads: [],       // [{ x, y, z, s, type }] butterflies land on these
  rabbits: new Set(),    // { centre: Vector3, react() }
  targets: new Set(),    // clickable meshes: { object, onPick() }
  burst: null,           // (position, colour, kind) => void
  hit: null,             // set by the flower layer: (flower) => void
  view: null,            // last camera pose, for tests
  star: null,            // where the falling star is, for tests
}
