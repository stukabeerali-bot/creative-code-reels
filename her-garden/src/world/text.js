// Painted lettering on a transparent plane, for wooden signs.
import * as THREE from 'three'

export function textPlane(text, width, height, color = '#fdf6e3', font = '600 %px "Cormorant Garamond", Georgia, serif') {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = Math.round((1024 * height) / width)
  const g = c.getContext('2d')
  const texture = new THREE.CanvasTexture(c)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const draw = () => {
    g.clearRect(0, 0, c.width, c.height)
    let size = c.height * 0.72
    g.font = font.replace('%', size)
    const w = g.measureText(text).width
    if (w > c.width * 0.94) { size *= (c.width * 0.94) / w; g.font = font.replace('%', size) }
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.lineWidth = size * 0.12; g.strokeStyle = 'rgba(40,20,8,.85)'
    g.strokeText(text, c.width / 2, c.height / 2)
    g.fillStyle = color
    g.fillText(text, c.width / 2, c.height / 2)
    texture.needsUpdate = true
  }
  draw()
  document.fonts.load(font.replace('%', 64)).then(draw).catch(() => {})
  return {
    geometry: new THREE.PlaneGeometry(width, height),
    material: new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.05 }),
  }
}
