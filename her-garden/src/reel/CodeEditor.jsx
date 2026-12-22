import '@fontsource/jetbrains-mono/400.css'
import { SCENE_H, MESSAGE } from '../config'

// the code that types itself under the scene, each file timed to what is on screen
const SNIPS = [
  { file: 'gardens.js', t0: 0.2, t1: 4.6, code: `// six gardens around one signpost
for (const garden of GARDENS) {
  for (const row of rowOffsets()) {
    const [x, z] = toWorld(garden, u, row);
    flowers.push({ x, z, garden });
  }
}` },
  { file: 'curve.js', t0: 4.8, t1: 7.4, code: `// long rows that flow into the distance
const bend = garden.bend * Math.sin((u - 11) * 0.11);
const across = row + bend;
x = dir.x * u - dir.z * across;
z = dir.z * u + dir.x * across;` },
  { file: 'flowers.glsl', t0: 7.6, t1: 11.2, code: `// every flower has a glowing night twin
vec4 day   = texture2D(atlas, uvDay);
vec4 night = texture2D(atlas, uvNight);
float k = smoothstep(0.0, 1.0,
          (uNight - 0.1 - seed * 0.45) / 0.35);
vec3 col = mix(day.rgb * sunlight,
               night.rgb * (1.0 + 1.7 * uNight), k);` },
  { file: 'sky.glsl', t0: 11.4, t1: 12.6, code: `// day -> sunset -> a starry night
c = mix(blueSky, sunsetSky, uDusk);
c = mix(c, nightSky + stars + moon, uNight);` },
  { file: 'fireflies.js', t0: 12.8, t1: 17.2, code: `// fireflies fly in and write it in the air
const pts = sampleText(${JSON.stringify(MESSAGE)}, "Great Vibes");
pts.forEach((p, i) => firefly[i].target = p);
hearts.forEach(h => h.points = heartCurve(70));
// shader: wander -> curl -> land
pos = mix(wander, target, g) + curl * sin(g * PI);` },
  { file: 'for-her.js', t0: 17.6, t1: 19.4, code: `garden.neverWilts = true;` },
]
const KW = /^(const|let|for|of|return|float|vec2|vec3|vec4|if|else|new|true)$/
function tokens(src) {
  const out = []; let i = 0
  while (i < src.length) {
    const r = src.slice(i); let m
    if ((m = r.match(/^\/\/[^\n]*/))) out.push(['c', m[0]])
    else if ((m = r.match(/^"[^"\n]*"/))) out.push(['s', m[0]])
    else if ((m = r.match(/^\d+(\.\d+)?/))) out.push(['nu', m[0]])
    else if ((m = r.match(/^[A-Za-z_][A-Za-z0-9_]*/))) out.push([KW.test(m[0]) ? 'k' : (src[i + m[0].length] === '(' ? 'f' : ''), m[0]])
    else if ((m = r.match(/^[{}()\[\];,.=+\-*\/<>]/))) out.push(['p', m[0]])
    else out.push(['', r[0]])
    i += out[out.length - 1][1].length
  }
  return out
}
SNIPS.forEach((s) => { s.tok = tokens(s.code); s.chars = [...s.code].length })
const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const CSS = `
#ed{position:fixed;left:14px;right:14px;top:${SCENE_H + 6}px;height:300px;border-radius:12px;background:#0b0c10;border:1px solid rgba(255,255,255,.09);overflow:hidden;font-family:'JetBrains Mono',monospace;color:#fff}
#ed .bar{height:28px;display:flex;align-items:center;gap:7px;padding:0 12px;background:#0f1015;border-bottom:1px solid rgba(255,255,255,.06)}
#ed .bar i{width:9px;height:9px;border-radius:50%;display:block}
#ed .bar span{margin-left:auto;font-size:10px;color:#6a6f84;letter-spacing:1px}
#tabs{display:flex;height:28px;border-bottom:1px solid rgba(255,255,255,.06);font-size:11px;color:#5c6072}
#tabs div{padding:0 14px;display:flex;align-items:center;border-right:1px solid rgba(255,255,255,.05)}
#tabs div.on{color:#fff;background:#14151c;box-shadow:inset 0 -2px 0 #ff6fa3}
#tabs div.done{color:#8b8fa3}
#code{position:absolute;top:58px;left:0;right:0;bottom:22px;padding:6px 0;font:16px/24px 'JetBrains Mono',monospace;white-space:pre;color:#d4d6e0;overflow:hidden}
#code .ln{display:flex}#code .n{width:40px;text-align:right;padding-right:14px;color:#3a3d4b;flex:none}
#code .k{color:#c792ea}#code .f{color:#82aaff}#code .s{color:#c3e88d}#code .nu{color:#f78c6c}#code .c{color:#6b7089;font-style:italic}#code .p{color:#89ddff}
#code .cur{display:inline-block;width:2px;height:18px;background:#ff6fa3;vertical-align:-3px;margin-left:1px}
#st{position:absolute;left:0;right:0;bottom:0;height:22px;border-top:1px solid rgba(255,255,255,.06);font-size:10px;color:#5c6072;display:flex;align-items:center;gap:14px;padding:0 12px}
#st .g{color:#7dffa1}`

export function CodeEditor() {
  return (
    <>
      <style>{CSS}</style>
      <div id="ed">
        <div className="bar"><i style={{ background: '#ff5f57' }} /><i style={{ background: '#febc2e' }} /><i style={{ background: '#28c840' }} /><span>her-garden — three.js</span></div>
        <div id="tabs" />
        <div id="code" />
        <div id="st"><span className="g">● live</span><span id="stf">JavaScript</span><span id="stl" /><span style={{ marginLeft: 'auto' }}>@arpita_techai</span></div>
      </div>
    </>
  )
}

export function updateEditor(t) {
  const code = document.getElementById('code')
  if (!code) return
  let k = 0
  for (let i = 0; i < SNIPS.length; i++) if (t >= SNIPS[i].t0) k = i
  const S = SNIPS[k]
  document.getElementById('tabs').innerHTML = SNIPS.slice(Math.max(0, k - 3), k + 1).map((s) => `<div class="${s === S ? 'on' : 'done'}">${s.file}</div>`).join('')
  const n = Math.floor(S.chars * Math.min(1, Math.max(0, (t - S.t0) / (S.t1 - S.t0))))
  let left = n, html = ''
  for (const [c, v] of S.tok) {
    if (left <= 0) break
    const part = [...v].slice(0, left).join(''); left -= [...v].length
    html += c ? `<span class="${c}">${esc(part)}</span>` : esc(part)
  }
  const blink = n < S.chars || Math.floor(t * 2.4) % 2 === 0 ? '<span class="cur"></span>' : ''
  const lines = (html + blink).split('\n')
  const VIS = 9, first = Math.max(0, lines.length - VIS)
  code.innerHTML = lines.slice(first).map((l, i) => `<div class="ln"><span class="n">${first + i + 1}</span><span>${l}</span></div>`).join('')
  document.getElementById('stf').textContent = S.file.endsWith('.glsl') ? 'GLSL' : 'JavaScript'
  document.getElementById('stl').textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].replace(/<[^>]+>/g, '').length + 1}`
}
