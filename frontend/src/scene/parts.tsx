import * as THREE from 'three'
import { AMBER, WOOD, type V3 } from './consts'

export function Box({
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

const SHELF_BOOKS = [
  ['#ef6f6c', AMBER, '#8c9cff', '#f6f8fa', '#4fb3a5'],
  ['#8c9cff', '#ef6f6c', '#f6f8fa', AMBER, '#cf6679'],
  ['#4fb3a5', '#f6f8fa', '#ef6f6c', '#8c9cff', AMBER],
]

/** Origin: centre of the shelf, mid-depth. Back panel sits 0.25 behind. */
export function Bookshelf({ position }: { position: V3 }) {
  return (
    <group position={position}>
      <Box p={[0, 1.3, -0.25]} s={[1.2, 2.4, 0.1]} c="#a06f3f" />
      <Box p={[-0.6, 1.3, 0]} s={[0.08, 2.4, 0.5]} c={WOOD} />
      <Box p={[0.6, 1.3, 0]} s={[0.08, 2.4, 0.5]} c={WOOD} />
      {[0.55, 1.25, 1.95].map((y, row) => (
        <group key={y}>
          <Box p={[0, y, 0]} s={[1.2, 0.06, 0.5]} c={WOOD} />
          {SHELF_BOOKS[row].map((color, i) => {
            const h = 0.35 + ((i + row) % 3) * 0.08
            return <Box key={i} p={[-0.47 + i * 0.2, y + 0.03 + h / 2, 0]} s={[0.15, h, 0.32]} c={color} />
          })}
        </group>
      ))}
    </group>
  )
}

/** Grows with the student's streak. */
export function Plant({ position, grow }: { position: V3; grow: number }) {
  return (
    <group position={position}>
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

/** Desk lamp. Origin sits on the desk surface. */
export function Lamp({ position }: { position: V3 }) {
  return (
    <group position={position}>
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
