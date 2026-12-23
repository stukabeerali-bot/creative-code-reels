# 🌷 The Enchanted Dutch Garden

A 3D Dutch flower farm you can walk around, made with React, Three.js (React Three Fiber) and Vite.

- **Six gardens:** Red Rose, Black Rose, Pink Rose, White Rose, White Tulip and Pink Tulip, each with only its own flower, in long curved rows.
- A **wooden signpost** with six arrows. Click one to travel there, and return at any time.
- **Six windmill flower fields** around the gardens, joined by a road, with tulips in six colours (pick N, NE, SE, S, SW or NW in the Gardens menu, or tap a windmill). Canals with moving water surround the estate.
- Dutch countryside: windmills, farmhouses, fields, trees, sky and clouds.
- **Day, sunset and night.** At night the flowers glow and the fireflies write a message in the sky above the signpost.
- Clickable flowers and rabbits, butterflies, nature sounds, an aerial map.
- A 20-second looping **reel** that you can save as a video.

Original project by **[@arpita_techai](https://instagram.com/arpita_techai)**.

## The love touches
- **Opening page:** "For meri jaaann · tap to enter", then the glide into the garden.
- **Our bench:** behind the signpost. Tap it after dark to sit and watch the stars.
- **Bouquet:** she chooses any flowers, as many of each as she likes (the 💐 button, or tap a flower in a garden).
- **Swan water:** two swans, floating lanterns and reflections on the north canal (Gardens menu).
- **12 floating hearts**, one in each garden and windmill field, each holding a reason.
- **Shooting stars** after dark: tap one to read a wish.
- **I LOVE YOU** in red roses, visible only from the aerial map.
- **The secret ending:** find all 12 and lanterns rise, then the letter opens.
- **Our song:** the ♫ button opens Spotify's official player. No recording is stored here.

Edit the words with `node tools/words.mjs open`, change `tools/words.json`, then `node tools/words.mjs save`.

## Run it
You need **Node.js 18+** (https://nodejs.org).

```bash
cd her-garden
npm install
npm run dev
```

| Link | What you see |
|---|---|
| http://localhost:5173/ | the interactive garden |
| http://localhost:5173/?reel | the reel, with a **Save video** button |
| http://localhost:5173/?reel&code | the reel with code typing below |

The page picks a quality level for the device. Add `?q=low` (or `&q=low`) if it is slow, or `q=high` for the fullest gardens.

## Controls
| | Computer | Phone / tablet |
|---|---|---|
| Walk | W A S D or arrows, scroll (Shift to run) | joystick |
| Look around | drag | drag |
| Flower or rabbit | click | tap |
| Aerial map | map button, then drag, right-drag, scroll | map button, then drag, twist, pinch |

## Make it yours ✏️
| What to change | Where |
|---|---|
| The words the fireflies write, and the opening page | `MESSAGE` in `src/config.js` |
| Garden names, colours, flower facts | `GARDENS` in `src/world/layout.js` |
| Day, sunset and night | `src/night/tod.js` |
| The reel camera | `KEYS` in `src/reel/path.js` |
| The reel title | `TITLE` in `src/reel/Reel.jsx` |
| Flower pictures | `tools/make_atlas.py` |

## Check it
```bash
npm test
npm run build
```

## Export a high-quality MP4 (optional)
Keep `npm run dev` running, then in a second terminal:
```bash
pip install playwright imageio-ffmpeg
playwright install chromium
python render.py
```
You get `her_garden_reel.mp4` (1080×1920, 30 fps).

## Publish
`netlify.toml` in the repository root tells Netlify to build this folder.
