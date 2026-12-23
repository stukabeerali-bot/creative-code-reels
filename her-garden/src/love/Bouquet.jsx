// Her own bouquet: any flowers, as many of each as she likes, wrapped and tied with a ribbon.
import { useEffect, useRef } from 'react'
import { useGarden } from '../store'
import { KINDS, ATLAS } from '../world/layout'
import { MAX_STEMS, FULL, spread } from './posy'
import { WORDS } from './words'

const W = 720, H = 880, TIE = [360, 640], ROWS = 6
export const flowerName = (k) => KINDS[k].name.replace(' Garden', '')

let atlas
const loadAtlas = () => atlas || (atlas = new Promise((done, fail) => {
  const img = new Image()
  img.onload = () => done(img)
  img.onerror = () => { atlas = null; fail(new Error('atlas')) }
  img.src = '/dutch/atlas.webp'
}))
const cell = (img, n, ctx, x, y, w, h, part = 1) =>
  ctx.drawImage(img, (n % ATLAS.cols) * 512, Math.floor(n / ATLAS.cols) * 512, 512, 512 * part, x, y, w, h * part)

/** where each head sits: a few are placed by hand, more form a round dome */
function places(n) {
  if (n <= 3) return [[[360, 320]], [[282, 325], [438, 325]], [[360, 245], [268, 375], [452, 375]]][n - 1] || []
  const radius = 48 * Math.sqrt(n)
  return Array.from({ length: n }, (_, i) => {
    const r = radius * Math.sqrt(i / (n - 1)), a = i * 2.39996 - Math.PI / 2
    return [360 + Math.cos(a) * r * 1.2, 300 + Math.sin(a) * r * 0.8]
  })
}

function draw(ctx, img, bouquet) {
  ctx.clearRect(0, 0, W, H)
  const [tx, ty] = TIE, n = bouquet.length
  if (n) {
    // greenery behind
    for (const [x, y, a, s] of [[170, 330, -0.7, 330], [550, 330, 0.7, 330], [360, 220, 0, 340], [250, 450, -0.35, 300], [470, 450, 0.35, 300]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); cell(img, ATLAS.leaves, ctx, -s / 2, -s / 2, s, s); ctx.restore()
    }
    const kinds = spread(bouquet)
    const blooms = places(n).map(([x, y], i) => [x, y, kinds[i]]).sort((a, b) => a[1] - b[1])   // back ones first
    const size = n <= 3 ? 265 : n <= 8 ? 240 : 218
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#3f6b2c'; ctx.lineWidth = 9
    for (const [x, y] of blooms) {
      ctx.beginPath(); ctx.moveTo(tx, ty + 30); ctx.quadraticCurveTo((x + tx) / 2, (y + ty) / 2 + 60, x, y + 30); ctx.stroke()
    }
    for (const [x, y, k] of blooms) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(((x - 360) / 260) * 0.6)
      cell(img, KINDS[k].cell, ctx, -size / 2, -size * 0.46, size, size, 0.72)
      ctx.restore()
    }
    // stems showing below the wrapping
    ctx.strokeStyle = '#3f6b2c'; ctx.lineWidth = 10
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(tx + i * 7, ty + 60); ctx.lineTo(tx + i * 20, ty + 215); ctx.stroke() }
  }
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
  const { bouquet, bouquetOpen, set, addBloom, removeBloom, fillBouquet, clearBouquet } = useGarden()
  const canvas = useRef()
  useEffect(() => {
    if (!bouquetOpen) return
    let gone = false
    loadAtlas().then((img) => { if (!gone && canvas.current) draw(canvas.current.getContext('2d'), img, bouquet) }, () => {})
    return () => { gone = true }
  }, [bouquetOpen, bouquet])
  if (!bouquetOpen) return null
  const close = () => set({ bouquetOpen: false })
  const n = bouquet.length
  return (
    <div className="letter bouquet" role="dialog" aria-modal="true" aria-label="Your bouquet">
      <article>
        <button className="close" onClick={close} aria-label="Close the bouquet">×</button>
        <h2>Your bouquet</h2>
        <canvas ref={canvas} width={W} height={H} role="img" aria-label={`A bouquet of ${n} flowers`} />
        <div className="florist">
          <p className="count" role="status">{n === 0 ? 'Tap any flower to add it' : n === MAX_STEMS ? `Full: ${n} flowers` : `${n} ${n === 1 ? 'flower' : 'flowers'}. Tap to add more`}</p>
          <div className="picker">
            {KINDS.map((kind, k) => {
              const count = bouquet.filter((b) => b === k).length
              return (
                <div className={`stem ${count ? 'in' : ''}`} key={kind.cell}>
                  <button className="add" onClick={() => addBloom(k)} disabled={n >= MAX_STEMS} aria-label={`Add a ${flowerName(k)}`}>
                    <i style={{ backgroundPosition: `${((kind.cell % ATLAS.cols) / (ATLAS.cols - 1)) * 100}% ${(Math.floor(kind.cell / ATLAS.cols) / (ROWS - 1)) * 100}%` }} />
                    <span>{flowerName(k)}</span>
                  </button>
                  {count > 0 && <>
                    <b aria-label={`${count} in the bouquet`}>{count}</b>
                    <button className="less" onClick={() => removeBloom(k)} aria-label={`Take out a ${flowerName(k)}`}>−</button>
                  </>}
                </div>
              )
            })}
          </div>
          <div className="tools">
            <button onClick={fillBouquet} disabled={!n || n >= FULL}>Fill it up</button>
            <button onClick={clearBouquet} disabled={!n}>Start again</button>
            {n > 0 && <button className="done" onClick={close}>Keep it ♥</button>}
          </div>
          {n > 0 && <p className="tag">{WORDS.bouquet}</p>}
        </div>
      </article>
    </div>
  )
}
