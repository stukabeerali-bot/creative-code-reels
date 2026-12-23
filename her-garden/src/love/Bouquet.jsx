// The bouquet: one flower from each of the six gardens, wrapped and tied with a ribbon.
import { useEffect, useRef } from 'react'
import { useGarden } from '../store'
import { GARDENS, ATLAS } from '../world/layout'
import { WORDS } from './words'

const W = 720, H = 880, TIE = [360, 640]
// where the twelve blooms sit, back row first: [x, y, tilt]
const SLOTS = [
  [190, 215, -0.42], [530, 215, 0.42], [305, 150, -0.13], [420, 155, 0.13],
  [135, 345, -0.6], [585, 345, 0.6], [255, 290, -0.26], [465, 290, 0.26], [362, 255, 0.01],
  [240, 440, -0.33], [482, 440, 0.33], [362, 405, -0.02],
]
// twelve places, two for each garden, arranged so that neighbours differ
const ORDER = [0, 1, 2, 3, 4, 5, 3, 4, 1, 2, 5, 0]

let atlas
const loadAtlas = () => atlas || (atlas = new Promise((done, fail) => {
  const img = new Image()
  img.onload = () => done(img)
  img.onerror = () => { atlas = null; fail(new Error('atlas')) }
  img.src = '/dutch/atlas.webp'
}))
const cell = (img, n, ctx, x, y, w, h, part = 1) =>
  ctx.drawImage(img, (n % ATLAS.cols) * 512, Math.floor(n / ATLAS.cols) * 512, 512, 512 * part, x, y, w, h * part)

function draw(ctx, img, picked) {
  ctx.clearRect(0, 0, W, H)
  if (!picked.length) return
  const [tx, ty] = TIE
  // greenery behind
  for (const [x, y, a, s] of [[170, 330, -0.7, 330], [550, 330, 0.7, 330], [360, 220, 0, 340], [250, 450, -0.35, 300], [470, 450, 0.35, 300]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); cell(img, ATLAS.leaves, ctx, -s / 2, -s / 2, s, s); ctx.restore()
  }
  const blooms = SLOTS.map((slot, i) => [slot, ORDER[i]]).filter(([, g]) => picked.includes(g))
  ctx.lineCap = 'round'
  for (const [[x, y]] of blooms) {
    ctx.strokeStyle = '#3f6b2c'; ctx.lineWidth = 9
    ctx.beginPath(); ctx.moveTo(tx, ty + 30); ctx.quadraticCurveTo((x + tx) / 2, (y + ty) / 2 + 60, x, y + 30); ctx.stroke()
  }
  for (const [[x, y, a], g] of blooms) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a)
    cell(img, GARDENS[g].cell, ctx, -115, -105, 230, 230, 0.72)
    ctx.restore()
  }
  // stems showing below the wrapping
  ctx.strokeStyle = '#3f6b2c'; ctx.lineWidth = 10
  for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(tx + i * 7, ty + 60); ctx.lineTo(tx + i * 20, ty + 215); ctx.stroke() }
  // the paper: two folds crossing in front of the stems
  const paper = (points, fill) => {
    ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath()
    ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = 'rgba(90,55,20,.35)'; ctx.lineWidth = 2; ctx.stroke()
  }
  ctx.save(); ctx.shadowColor = 'rgba(40,20,5,.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8
  paper([[135, 430], [425, 545], [395, 790], [325, 790]], '#d9b98a')
  paper([[585, 430], [250, 570], [325, 790], [395, 790]], '#e8cfa4')
  ctx.restore()
  // the ribbon bow
  ctx.save(); ctx.translate(tx, ty + 25)
  ctx.fillStyle = '#a80f33'; ctx.strokeStyle = '#7a0a24'; ctx.lineWidth = 3
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(s * 70, -70, s * 150, -30, s * 105, 12); ctx.bezierCurveTo(s * 80, 34, s * 35, 20, 0, 0); ctx.fill(); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(s * 6, 8); ctx.quadraticCurveTo(s * 45, 60, s * 62, 135); ctx.lineTo(s * 40, 122); ctx.lineTo(s * 24, 140); ctx.quadraticCurveTo(s * 20, 65, s * -6, 14); ctx.closePath(); ctx.fill(); ctx.stroke()
  }
  ctx.beginPath(); ctx.ellipse(0, 3, 20, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.restore()
}

export default function Bouquet() {
  const { bouquet, bouquetOpen, set, travel } = useGarden()
  const canvas = useRef()
  const full = bouquet.length === GARDENS.length
  useEffect(() => {
    if (!bouquetOpen) return
    let gone = false
    loadAtlas().then((img) => { if (!gone && canvas.current) draw(canvas.current.getContext('2d'), img, bouquet) }, () => {})
    return () => { gone = true }
  }, [bouquetOpen, bouquet])
  if (!bouquetOpen) return null
  const close = () => set({ bouquetOpen: false })
  return (
    <div className="letter bouquet" role="dialog" aria-modal="true" aria-label="Your bouquet">
      <article>
        <button className="close" onClick={close} aria-label="Close the bouquet">×</button>
        <h2>{full ? 'For you' : 'Your bouquet'}</h2>
        {bouquet.length > 0 && <canvas ref={canvas} width={W} height={H} role="img" aria-label={`A bouquet of ${bouquet.length} kinds of flower`} />}
        {full ? (
          <>
            <p className="tag">{WORDS.bouquet}</p>
            <button className="pill" onClick={close}>Keep it ♥</button>
          </>
        ) : (
          <>
            <p>{bouquet.length} of 6 picked. Tap a flower in each garden, then choose “Add to my bouquet”.</p>
            <div className="missing">
              {GARDENS.map((g, i) => !bouquet.includes(i) && (
                <button key={g.id} onClick={() => travel(g.id)}><i style={{ background: g.color }} />{g.name.replace(' Garden', '')}</button>
              ))}
            </div>
          </>
        )}
      </article>
    </div>
  )
}
