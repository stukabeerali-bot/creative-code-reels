// The words the fireflies write at night. Change this to any name or message.
export const MESSAGE = 'For meri jaaann'

const q = new URLSearchParams(window.location.search)
export const params = q
export const REEL = q.has('reel')
export const CODE = REEL && q.has('code')
export const SCENE_H = 860
export const COARSE = window.matchMedia?.('(pointer: coarse)').matches || q.has('touch')

// ?q=low | medium | high. Without it, phones and tablets get "low", small computers "medium".
export const QUALITY_NAME = ['low', 'medium', 'high'].includes(q.get('q')) ? q.get('q')
  : COARSE || Math.min(window.innerWidth, window.innerHeight) < 600 ? 'low' : (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'medium'
export const QUALITY = {
  low: { step: 1.6, grass: 26000, dpr: 1.25, msaa: 0, rabbits: 8, butterflies: 8, ground: 1024 },
  medium: { step: 1.2, grass: 60000, dpr: 1.5, msaa: 4, rabbits: 10, butterflies: 14, ground: 2048 },
  high: { step: 1, grass: 110000, dpr: 1.75, msaa: 4, rabbits: 11, butterflies: 20, ground: 2048 },
}[QUALITY_NAME]
