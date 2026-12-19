import { Canvas } from '@react-three/fiber'
import { Owl } from './Owl'
import { CANVAS_STYLE, GL } from './consts'
import type { Mood } from './mood'

/** The owl alone, for the ask / lesson / practice screens. */
export function DockScene({ mood }: { mood: Mood }) {
  return (
    <Canvas
      style={CANVAS_STYLE}
      dpr={[1, 1.5]}
      gl={GL}
      camera={{ position: [0, 0.8, 3.1], fov: 32 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.62, 0)}
    >
      <ambientLight intensity={2} color="#cfe3ee" />
      <directionalLight position={[2, 3, 4]} intensity={2.4} color="#ffe3b8" />
      <Owl mood={mood} position={[0, 0, 0]} scale={1.05} />
    </Canvas>
  )
}
