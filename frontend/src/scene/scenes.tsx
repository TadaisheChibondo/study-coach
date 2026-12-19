import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Owl } from './Owl'
import type { Mood } from './mood'

type V3 = [number, number, number]

const damp = THREE.MathUtils.damp
// pan-y so a finger on the canvas still scrolls the page
const CANVAS_STYLE = { touchAction: 'pan-y' } as const
const GL = { antialias: true, powerPreference: 'low-power' } as const

// Palette (matches index.css)
const AMBER = '#ffb547'
const WOOD = '#c8935a'
const WALL = '#2f6070'
const WALL_SIDE = '#27535f'

function Box({
  p,
  s,
  c,
  r,
  glow,
  glowAmount = 1,
}: {
  p: V3
  s: V3
  c: string
  r?: V3
  glow?: string
  glowAmount?: number
}) {
  return (
    <mesh position={p} rotation={r}>
      <boxGeometry args={s} />
      <meshStandardMaterial
        color={c}
        roughness={0.85}
        emissive={glow ?? '#000000'}
        emissiveIntensity={glow ? glowAmount : 0}
      />
    </mesh>
  )
}

/** Camera drifts a little with the pointer / finger so the room feels deep. */
function ParallaxRig({ base, target, amount = 0.5 }: { base: V3; target: V3; amount?: number }) {
  useFrame(({ camera, pointer }, delta) => {
    const dt = Math.min(delta, 0.05)
    camera.position.x = damp(camera.position.x, base[0] + pointer.x * amount, 3, dt)
    camera.position.y = damp(camera.position.y, base[1] + pointer.y * amount * 0.5, 3, dt)
    camera.lookAt(target[0], target[1], target[2])
  })
  return null
}

/* ------------------------------------------------------------------ */
/* Home: the study room                                                */
/* ------------------------------------------------------------------ */

const SHELF_BOOKS = [
  ['#ef6f6c', AMBER, '#8c9cff', '#f6f8fa', '#4fb3a5'],
  ['#8c9cff', '#ef6f6c', '#f6f8fa', AMBER, '#cf6679'],
  ['#4fb3a5', '#f6f8fa', '#ef6f6c', '#8c9cff', AMBER],
]

function Bookshelf() {
  return (
    <group>
      <Box p={[2.45, 1.3, -2.45]} s={[1.2, 2.4, 0.1]} c="#a06f3f" />
      <Box p={[1.85, 1.3, -2.2]} s={[0.08, 2.4, 0.5]} c={WOOD} />
      <Box p={[3.05, 1.3, -2.2]} s={[0.08, 2.4, 0.5]} c={WOOD} />
      {[0.55, 1.25, 1.95].map((y, row) => (
        <group key={y}>
          <Box p={[2.45, y, -2.2]} s={[1.2, 0.06, 0.5]} c={WOOD} />
          {SHELF_BOOKS[row].map((color, i) => {
            const h = 0.35 + ((i + row) % 3) * 0.08
            return (
              <Box key={i} p={[1.98 + i * 0.2, y + 0.03 + h / 2, -2.2]} s={[0.15, h, 0.32]} c={color} />
            )
          })}
        </group>
      ))}
    </group>
  )
}

/** Grows with the student's streak. */
function Plant({ grow }: { grow: number }) {
  return (
    <group position={[-2.3, 0, -1.6]}>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.22, 0.17, 0.34, 20]} />
        <meshStandardMaterial color="#e8765f" roughness={0.9} />
      </mesh>
      <group position={[0, 0.34, 0]} scale={grow}>
        {[
          { r: [0, 0, 0] as V3, y: 0.3, s: 0.38 },
          { r: [0.4, 0, 0.5] as V3, y: 0.26, s: 0.3 },
          { r: [-0.4, 0, -0.5] as V3, y: 0.26, s: 0.3 },
          { r: [0.5, 0, -0.4] as V3, y: 0.22, s: 0.26 },
          { r: [-0.5, 0, 0.4] as V3, y: 0.22, s: 0.26 },
        ].map((l, i) => (
          <mesh key={i} position={[0, l.y, 0]} rotation={l.r} scale={[0.4, 1, 0.2]}>
            <sphereGeometry args={[l.s, 14, 10]} />
            <meshStandardMaterial color={i % 2 ? '#4fb37f' : '#5cc78f'} roughness={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Lamp() {
  return (
    <group position={[-0.2, 0.91, -1.0]}>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.13, 0.15, 0.04, 20]} />
        <meshStandardMaterial color="#2a3b45" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.72, 10]} />
        <meshStandardMaterial color="#2a3b45" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <coneGeometry args={[0.24, 0.26, 24, 1, true]} />
        <meshStandardMaterial color={AMBER} emissive={AMBER} emissiveIntensity={0.7} side={THREE.DoubleSide} />
      </mesh>
      <pointLight position={[0, 0.6, 0.1]} intensity={14} distance={7} decay={2} color={AMBER} />
    </group>
  )
}

function Room({ mood, plant }: { mood: Mood; plant: number }) {
  return (
    <group>
      {/* shell */}
      <Box p={[0, -0.1, 0.1]} s={[6.4, 0.2, 5.4]} c="#8a5d3b" />
      <Box p={[0.3, 0.01, 0.7]} s={[2.8, 0.02, 1.8]} c="#cf6679" />
      <Box p={[0, 1.6, -2.6]} s={[6.4, 3.2, 0.2]} c={WALL} />
      <Box p={[-3.1, 1.6, 0.1]} s={[0.2, 3.2, 5.4]} c={WALL_SIDE} />

      {/* board */}
      <Box p={[0.5, 2.0, -2.46]} s={[2.7, 1.5, 0.06]} c={WOOD} />
      <Box p={[0.5, 2.0, -2.42]} s={[2.5, 1.3, 0.04]} c="#12343e" />
      <Box p={[0.0, 2.3, -2.39]} s={[1.2, 0.03, 0.01]} c="#dfeff2" />
      <Box p={[0.25, 2.1, -2.39]} s={[1.6, 0.03, 0.01]} c="#dfeff2" />
      <Box p={[-0.05, 1.9, -2.39]} s={[0.9, 0.03, 0.01]} c={AMBER} />
      <Box p={[0.75, 1.7, -2.39]} s={[0.5, 0.03, 0.01]} c="#dfeff2" />

      {/* window */}
      <Box p={[-2.98, 2.1, -0.7]} s={[0.08, 1.5, 1.5]} c={WOOD} />
      <Box p={[-2.94, 2.1, -0.7]} s={[0.04, 1.3, 1.3]} c="#ffd08a" glow="#ffd08a" glowAmount={0.9} />

      {/* desk */}
      <Box p={[0.5, 0.85, -0.7]} s={[2.2, 0.12, 1.1]} c={WOOD} />
      {([[-0.5, -1.1], [1.5, -1.1], [-0.5, -0.3], [1.5, -0.3]] as const).map(([x, z]) => (
        <Box key={`${x}${z}`} p={[x, 0.4, z]} s={[0.1, 0.8, 0.1]} c="#a06f3f" />
      ))}
      <Box p={[1.2, 0.97, -0.95]} s={[0.5, 0.12, 0.36]} c="#ef6f6c" />
      <Box p={[1.22, 1.09, -0.95]} s={[0.44, 0.1, 0.32]} c={AMBER} r={[0, 0.2, 0]} />
      <Box p={[-0.1, 0.92, -0.4]} s={[0.5, 0.02, 0.38]} c="#f6f8fa" r={[0, -0.25, 0]} />

      <Lamp />
      <Bookshelf />
      <Plant grow={plant} />

      <Owl mood={mood} position={[0.6, 0.91, -0.6]} scale={0.95} />
    </group>
  )
}

export function HomeScene({ mood, streak }: { mood: Mood; streak: number }) {
  const plant = 0.6 + (Math.min(streak, 7) / 7) * 0.6
  return (
    <Canvas
      style={CANVAS_STYLE}
      dpr={[1, 1.5]}
      gl={GL}
      camera={{ position: [0, 2.4, 6], fov: 38 }}
    >
      {/* Light levels: if the room looks too dark/bright, tune these three numbers */}
      <ambientLight intensity={1.6} color="#9fc4d6" />
      <directionalLight position={[3, 5, 4]} intensity={2.2} color="#ffe3b8" />
      <ParallaxRig base={[0, 2.4, 6]} target={[0, 1.3, -0.6]} amount={0.6} />
      <Room mood={mood} plant={plant} />
    </Canvas>
  )
}

/* ------------------------------------------------------------------ */
/* Login: the door                                                     */
/* ------------------------------------------------------------------ */

function Door({ ajar, open }: { ajar: number; open: boolean }) {
  const hinge = useRef<THREE.Group>(null)

  useFrame((_, delta) => {
    if (!hinge.current) return
    const target = open ? 1.9 : ajar * 0.2
    hinge.current.rotation.y = damp(
      hinge.current.rotation.y,
      -target,
      open ? 3 : 6,
      Math.min(delta, 0.05)
    )
  })

  return (
    <group ref={hinge} position={[-0.7, 0, 0]}>
      <Box p={[0.7, 1.2, 0]} s={[1.4, 2.4, 0.1]} c="#ef6f6c" />
      <Box p={[0.7, 1.7, 0.06]} s={[0.9, 0.85, 0.03]} c="#f48a86" />
      <Box p={[0.7, 0.6, 0.06]} s={[0.9, 0.85, 0.03]} c="#f48a86" />
      <mesh position={[1.2, 1.1, 0.1]}>
        <sphereGeometry args={[0.06, 16, 12]} />
        <meshStandardMaterial color={AMBER} roughness={0.4} metalness={0.3} />
      </mesh>
    </group>
  )
}

function LoginRig({ open }: { open: boolean }) {
  useFrame(({ camera, pointer }, delta) => {
    const dt = Math.min(delta, 0.05)
    camera.position.z = damp(camera.position.z, open ? 0.5 : 6.2, open ? 2.4 : 3, dt)
    camera.position.x = damp(camera.position.x, open ? 0 : pointer.x * 0.4, 3, dt)
    camera.position.y = damp(camera.position.y, 1.5 + (open ? 0 : pointer.y * 0.2), 3, dt)
    camera.lookAt(0, 1.4, -2)
  })
  return null
}

export function LoginScene({ ajar, open }: { ajar: number; open: boolean }) {
  return (
    <Canvas
      style={CANVAS_STYLE}
      dpr={[1, 1.5]}
      gl={GL}
      camera={{ position: [0, 1.5, 6.2], fov: 40 }}
    >
      <fog attach="fog" args={['#0c2029', 9, 24]} />
      <ambientLight intensity={1.5} color="#9fc4d6" />
      <directionalLight position={[2, 4, 6]} intensity={1.8} color="#ffe3b8" />
      <LoginRig open={open} />

      {/* floor + wall with a door-shaped hole */}
      <Box p={[0, -0.1, -2]} s={[30, 0.2, 30]} c="#6b4a32" />
      <Box p={[-4.7, 3, -0.1]} s={[8, 6, 0.3]} c={WALL} />
      <Box p={[4.7, 3, -0.1]} s={[8, 6, 0.3]} c={WALL} />
      <Box p={[0, 4.2, -0.1]} s={[1.4, 3.6, 0.3]} c={WALL} />
      {/* trim */}
      <Box p={[-0.76, 1.25, 0.06]} s={[0.12, 2.5, 0.16]} c="#f3ead7" />
      <Box p={[0.76, 1.25, 0.06]} s={[0.12, 2.5, 0.16]} c="#f3ead7" />
      <Box p={[0, 2.46, 0.06]} s={[1.64, 0.12, 0.16]} c="#f3ead7" />

      {/* the lit room behind the door */}
      <mesh position={[0, 2, -3]}>
        <planeGeometry args={[8, 6]} />
        <meshBasicMaterial color="#ffd9a0" />
      </mesh>
      <pointLight position={[0, 1.6, -1]} intensity={14} distance={6} decay={2} color={AMBER} />
      <Owl mood={open ? 'happy' : 'idle'} position={[0, 0, -1.5]} scale={0.9} />

      <Door ajar={ajar} open={open} />
    </Canvas>
  )
}

/* ------------------------------------------------------------------ */
/* Dock: the owl alone, for lesson + practice screens                  */
/* ------------------------------------------------------------------ */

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
