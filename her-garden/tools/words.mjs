// The love words are stored packed, so they are not readable just by browsing the repository.
// (This is not a lock: anyone who opens the website can read them.)
//   node tools/words.mjs open   -> writes tools/words.json for you to edit
//   node tools/words.mjs save   -> packs tools/words.json into src/love/words.js
import { readFileSync, writeFileSync } from 'node:fs'
const js = new URL('../src/love/words.js', import.meta.url), json = new URL('./words.json', import.meta.url)
if (process.argv[2] === 'open') {
  const { WORDS } = await import(js)
  writeFileSync(json, JSON.stringify(WORDS, null, 1))
} else if (process.argv[2] === 'save') {
  const packed = Buffer.from(JSON.stringify(JSON.parse(readFileSync(json, 'utf8'))), 'utf8').toString('base64')
  writeFileSync(js, `// packed by tools/words.mjs: edit with \`node tools/words.mjs open\`\nconst PACKED = '${packed}'\nexport const WORDS = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(PACKED), (c) => c.charCodeAt(0))))\n`)
} else console.log('use: node tools/words.mjs open | save')
