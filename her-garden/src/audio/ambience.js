// Synthesised garden sounds (no audio files): breeze, rustling leaves, birdsong by day,
// crickets by night, and little chimes. Created only after a tap, as browsers require.
let ctx = null, master = null, birds = null, crickets = null, timer = null
let on = false, volume = 0.7, night = 0

function noiseBuffer(c, seconds = 3) {
  const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate)
  const d = b.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
    d[i] = last * 3.5
  }
  return b
}
function lfo(c, freq, depth, target) {
  const o = c.createOscillator(), g = c.createGain()
  o.frequency.value = freq
  g.gain.value = depth
  o.connect(g).connect(target)
  o.start()
}
function note(out, freq, t, length, peak, slide = 1) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.frequency.setValueAtTime(freq, t)
  if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + length * 0.8)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + length + 0.02)
}

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  birds = ctx.createGain(); birds.connect(master)
  crickets = ctx.createGain(); crickets.connect(master)
  const nb = noiseBuffer(ctx)
  for (const [type, freq, gain, rate, depth] of [['lowpass', 420, 0.22, 0.05, 0.11], ['highpass', 2600, 0.03, 0.09, 0.022]]) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    src.buffer = nb; src.loop = true
    f.type = type; f.frequency.value = freq; g.gain.value = gain
    src.connect(f).connect(g).connect(master)
    lfo(ctx, rate, depth, g.gain)
    src.start(0, Math.random() * 2)
  }
  let nextBird = 0
  timer = setInterval(() => {
    if (!on) return
    const t = ctx.currentTime + 0.05
    if (night < 0.6 && t > nextBird) {
      nextBird = t + 1.2 + Math.random() * 4
      const base = 2400 + Math.random() * 2200
      for (let i = 0, n = 2 + Math.floor(Math.random() * 5); i < n; i++)
        note(birds, base * (0.85 + Math.random() * 0.4), t + i * 0.13, 0.09, 0.05 * (1 - night), Math.random() < 0.5 ? 1.45 : 0.7)
    }
    if (night > 0.3) for (let i = 0; i < 4; i++) note(crickets, 4300, t + i * 0.055, 0.04, 0.02 * night)
  }, 450)
}

function fadeMaster() {
  const t = ctx.currentTime
  master.gain.cancelScheduledValues(t)
  master.gain.setValueAtTime(master.gain.value, t)
  master.gain.linearRampToValueAtTime(on ? volume : 0, t + 0.6)
}
export function setAmbience(value) {
  on = value
  if (on && !ctx) build()
  if (!ctx) return
  if (on) ctx.resume()
  fadeMaster()
}
export function setVolume(v) { volume = v; if (ctx) fadeMaster() }
export function setNightMix(n) { night = n }
export function chime(kind) {
  if (!on || !ctx) return
  const t = ctx.currentTime + 0.01
  if (kind === 'rabbit') [520, 780].forEach((f, i) => note(master, f, t + i * 0.11, 0.14, 0.18, 1.3))
  else [880, 1108.7, 1318.5].forEach((f, i) => note(master, f, t + i * 0.07, 0.7, 0.1))
}
