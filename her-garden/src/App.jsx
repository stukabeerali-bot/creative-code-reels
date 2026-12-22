import { Component, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import World from './World'
import Overlay from './ui/Overlay'
import { REEL, CODE, SCENE_H, QUALITY, params } from './config'
import { CodeEditor } from './reel/CodeEditor'
import { ReelOverlay } from './reel/Reel'
import { useGarden, live, input } from './store'

// a small handle for testing: add ?debug to the address
if (params.has('debug')) window.__garden = { useGarden, live, input }

class Guard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="fallback">
        <h1>The garden could not open</h1>
        <p>Please check your connection, make sure your browser has 3D graphics (WebGL) turned on, then try again.</p>
        <button className="pill" onClick={() => window.location.reload()}>Try again</button>
      </div>
    )
  }
}

export default function App() {
  return (
    <Guard>
      <div style={CODE ? { position: 'fixed', left: 0, top: 0, width: '100%', height: SCENE_H } : { position: 'fixed', inset: 0 }}>
        <Canvas
          frameloop={REEL ? 'never' : 'always'}
          dpr={[1, QUALITY.dpr]}
          gl={{ preserveDrawingBuffer: REEL, antialias: false, powerPreference: 'high-performance' }}
          camera={{ fov: 55, near: 0.1, far: 2000, position: [0, 1.55, 6] }}
        >
          <Suspense fallback={null}>
            <World />
          </Suspense>
        </Canvas>
      </div>
      {CODE && <><style>{'html,body,#root{background:#000 !important}'}</style><CodeEditor /></>}
      {REEL ? <ReelOverlay /> : <Overlay />}
    </Guard>
  )
}
