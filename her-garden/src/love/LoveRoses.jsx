// "I LOVE YOU" planted in red roses on a cream bed. It is only shown on the aerial map.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import '@fontsource/manrope/700.css'
import { LOVE_BOX } from './places'
import { layer } from '../world/Flowers'
import { rng } from '../world/terrain'
import { windUniforms } from '../shaders/wind'
import { tod } from '../night/tod'
import { useGarden } from '../store'

const K = 12                                       // canvas pixels per metre
const W = LOVE_BOX.half * 2, D = LOVE_BOX.z1 - LOVE_BOX.z0

function paint() {
  const c = document.createElement('canvas')
  c.width = W * K; c.height = D * K
  const g = c.getContext('2d', { willReadFrequently: true })
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
  const word = (text, x, y, width, height) => {
    g.font = `700 ${height * K}px Manrope, system-ui, sans-serif`
    const size = Math.min(height, (height * width * K) / g.measureText(text).width)
    g.font = `700 ${size * K}px Manrope, system-ui, sans-serif`
    g.lineWidth = K * 0.9; g.strokeStyle = g.fillStyle = '#c4122f'
    g.strokeText(text, x * K, y * K); g.fillText(text, x * K, y * K)
  }
  word('I LOVE', W / 2, D * 0.29, W * 0.88, 21)
  word('YOU', W * 0.39, D * 0.73, W * 0.5, 21)
  g.save()
  g.translate(W * 0.78 * K, D * 0.72 * K)
  g.beginPath()
  for (let i = 0; i <= 90; i++) {
    const t = (i / 90) * Math.PI * 2, s = 0.5 * K
    g.lineTo(s * 16 * Math.sin(t) ** 3, -s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)))
  }
  g.closePath(); g.fill()
  g.restore()
  return c
}

export default function LoveRoses({ msaa }) {
  const tex = useLoader(THREE.TextureLoader, '/dutch/atlas.webp')
  const group = useRef()
  const [fontReady, setFontReady] = useState(false)
  useEffect(() => { document.fonts.load('700 100px Manrope').finally(() => setFontReady(true)) }, [])
  const { ground, roses } = useMemo(() => {
    const letters = paint()
    const data = letters.getContext('2d').getImageData(0, 0, letters.width, letters.height).data
    const R = rng(1402), items = []
    for (let v = 0.3; v < D; v += 0.62) for (let u = 0.3; u < W; u += 0.62) {
      if (data[(Math.floor(v * K) * letters.width + Math.floor(u * K)) * 4 + 3] < 140) continue
      items.push({ x: u - LOVE_BOX.half + (R() - 0.5) * 0.15, z: LOVE_BOX.z0 + v + (R() - 0.5) * 0.15, h: 1 + R() * 0.25, roll: (R() - 0.5) * 0.5, flip: R() < 0.5 ? -1 : 1, seed: R() })
    }
    const bed = document.createElement('canvas')
    bed.width = letters.width; bed.height = letters.height
    const g = bed.getContext('2d')
    g.fillStyle = '#f4e6d2'; g.fillRect(0, 0, bed.width, bed.height)
    g.strokeStyle = '#e8739b'; g.lineWidth = K * 2; g.strokeRect(K, K, bed.width - 2 * K, bed.height - 2 * K)
    g.drawImage(letters, 0, 0)
    const ground = new THREE.CanvasTexture(bed)
    ground.colorSpace = THREE.SRGBColorSpace
    ground.anisotropy = 8
    const uniforms = { ...windUniforms, uNight: tod.uNight, uLight: tod.uLight, uFog: tod.uFog, uFogRange: tod.uFogRange, uHit: { value: new THREE.Vector2(1e5, 1e5) }, uHitTime: { value: -100 } }
    return { ground, roses: layer(items, () => 0, tex, uniforms, msaa) }
  }, [tex, msaa, fontReady])
  useFrame(() => (group.current.visible = useGarden.getState().mode === 'aerial'))
  return (
    <group ref={group} visible={false}>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.03, (LOVE_BOX.z0 + LOVE_BOX.z1) / 2]}>
        <planeGeometry args={[W, D]} />
        <meshLambertMaterial map={ground} />
      </mesh>
      <primitive object={roses} />
    </group>
  )
}
