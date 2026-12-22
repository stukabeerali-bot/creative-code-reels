import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { tod } from './tod'

// A camera-facing message made from warm points of light. It follows the visitor
// through the live garden and only appears as the atmosphere becomes night.
export default function FireflyMessage() {
  const { camera } = useThree()
  const material = useRef(null)

  useEffect(() => {
    let points
    let disposed = false
    const build = () => {
      if (disposed) return
      const canvas = document.createElement('canvas')
      canvas.width = 1100
      canvas.height = 280
      const context = canvas.getContext('2d')
      if (!context) return
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.font = 'italic 170px Georgia, serif'
      context.textAlign = 'center'
      context.textBaseline = 'alphabetic'
      context.fillStyle = '#fff'
      context.fillText('for you', 550, 214)

      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
      const positions = []
      for (let y = 20; y < 260; y += 4) {
        for (let x = 20; x < 1080; x += 4) {
          if (pixels[(y * canvas.width + x) * 4 + 3] > 100) {
            positions.push((x - 550) * 0.0062, (214 - y) * 0.0062, 0)
          }
        }
      }
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      const mat = new THREE.PointsMaterial({
        color: '#ffe7a1',
        size: 0.045,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      })
      material.current = mat
      points = new THREE.Points(geometry, mat)
      points.position.set(0, 0, -8)
      points.frustumCulled = false
      camera.add(points)
    }

    if (document.fonts?.ready) document.fonts.ready.then(build)
    else build()

    return () => {
      disposed = true
      if (points) {
        camera.remove(points)
        points.geometry.dispose()
        points.material.dispose()
      }
      material.current = null
    }
  }, [camera])

  useFrame((_, dt) => {
    if (material.current) {
      material.current.opacity = THREE.MathUtils.damp(
        material.current.opacity,
        THREE.MathUtils.smoothstep(tod.uNight.value, 0.28, 0.88),
        2.4,
        dt,
      )
    }
  })

  return null
}
