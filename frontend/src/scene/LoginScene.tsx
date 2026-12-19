import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Owl } from './Owl'
import { Box } from './parts'
import { AMBER, CANVAS_STYLE, FONT_DISPLAY, GL, WALL, damp } from './consts'
import { useCanvasTexture, useFontsReady } from './textures'
import type { LockKey, LockStatus } from './types'

const KEY_ROWS: LockKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['back', '0', 'enter'],
]

const STATUS_COLOR: Record<LockStatus, string> = {
  idle: AMBER,
  checking: AMBER,
  error: '#ff6b7a',
  open: '#5cc78f',
}

function drawKeyLabel(ctx: CanvasRenderingContext2D, w: number, h: number, k: LockKey) {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#18202f'
  ctx.strokeStyle = '#18202f'
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (k === 'back') {
    ctx.beginPath()
    ctx.moveTo(96, 64)
    ctx.lineTo(34, 64)
    ctx.moveTo(34, 64)
    ctx.lineTo(60, 38)
    ctx.moveTo(34, 64)
    ctx.lineTo(60, 90)
    ctx.stroke()
  } else if (k === 'enter') {
    ctx.beginPath()
    ctx.moveTo(32, 68)
    ctx.lineTo(56, 92)
    ctx.lineTo(98, 40)
    ctx.stroke()
  } else {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 92px ${FONT_DISPLAY}`
    ctx.fillText(k, w / 2, h / 2 + 6)
  }
}

function KeyButton({
  k,
  x,
  y,
  fonts,
  disabled,
  onPress,
}: {
  k: LockKey
  x: number
  y: number
  fonts: boolean
  disabled: boolean
  onPress: (k: LockKey) => void
}) {
  const group = useRef<THREE.Group>(null)
  const down = useRef(false)
  const tex = useCanvasTexture(128, 128, (ctx, w, h) => drawKeyLabel(ctx, w, h, k), `${k}-${fonts}`)
  const color = k === 'enter' ? AMBER : k === 'back' ? '#c3ced6' : '#e9eef2'

  useFrame((_, delta) => {
    if (!group.current) return
    group.current.position.z = damp(group.current.position.z, down.current ? -0.02 : 0, 30, Math.min(delta, 0.05))
  })

  return (
    <group
      ref={group}
      position={[x, y, 0]}
      onPointerDown={(e) => {
        e.stopPropagation()
        down.current = true
        if (!disabled) onPress(k)
      }}
      onPointerUp={() => {
        down.current = false
      }}
      onPointerOut={() => {
        down.current = false
      }}
    >
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[0.19, 0.19, 0.04]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[0.16, 0.16]} />
        <meshBasicMaterial map={tex} transparent toneMapped={false} />
      </mesh>
    </group>
  )
}

/** The lock plate mounted on the door. Origin = plate centre. */
function LockPlate({
  pinLength,
  status,
  onKey,
}: {
  pinLength: number
  status: LockStatus
  onKey: (k: LockKey) => void
}) {
  const shake = useRef<THREE.Group>(null)
  const errorAt = useRef(-10)
  const last = useRef<LockStatus>(status)
  const fonts = useFontsReady()
  const busy = status === 'checking' || status === 'open'
  const dots = Math.min(Math.max(4, pinLength), 8)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (last.current !== status) {
      last.current = status
      if (status === 'error') errorAt.current = t
    }
    if (!shake.current) return
    const age = t - errorAt.current
    shake.current.position.x = age < 0.5 ? Math.sin(age * 60) * 0.02 * (1 - age / 0.5) : 0
  })

  return (
    <group position={[0.7, 1.2, 0.075]}>
      <group ref={shake}>
        <Box p={[0, 0, 0]} s={[0.8, 1.34, 0.05]} c="#1c2f38" />
        <Box p={[0, 0.5, 0.03]} s={[0.62, 0.2, 0.01]} c="#0b1a20" />

        {Array.from({ length: dots }).map((_, i) => (
          <mesh key={i} position={[(i - (dots - 1) / 2) * 0.085, 0.5, 0.037]}>
            <circleGeometry args={[0.025, 16]} />
            <meshBasicMaterial color={i < pinLength ? STATUS_COLOR[status] : '#3a4a52'} toneMapped={false} />
          </mesh>
        ))}

        {/* status light under the display */}
        <mesh position={[0, 0.37, 0.03]}>
          <planeGeometry args={[0.62, 0.015]} />
          <meshBasicMaterial color={STATUS_COLOR[status]} toneMapped={false} />
        </mesh>

        <group position={[0, 0, 0.025]}>
          {KEY_ROWS.map((row, r) =>
            row.map((k, c) => (
              <KeyButton
                key={k}
                k={k}
                x={(c - 1) * 0.24}
                y={0.22 - r * 0.24}
                fonts={fonts}
                disabled={busy}
                onPress={onKey}
              />
            ))
          )}
        </group>
      </group>
    </group>
  )
}

function Door({
  pinLength,
  status,
  onKey,
}: {
  pinLength: number
  status: LockStatus
  onKey: (k: LockKey) => void
}) {
  const hinge = useRef<THREE.Group>(null)
  const open = status === 'open'

  useFrame((_, delta) => {
    if (!hinge.current) return
    hinge.current.rotation.y = damp(hinge.current.rotation.y, open ? -1.9 : 0, 3, Math.min(delta, 0.05))
  })

  return (
    <group ref={hinge} position={[-0.7, 0, 0]}>
      <Box p={[0.7, 1.2, 0]} s={[1.4, 2.4, 0.1]} c="#ef6f6c" />
      <Box p={[0.7, 0.12, 0.055]} s={[1.3, 0.2, 0.02]} c="#d85a58" />
      <mesh position={[1.28, 0.95, 0.1]}>
        <sphereGeometry args={[0.05, 16, 12]} />
        <meshStandardMaterial color={AMBER} roughness={0.4} metalness={0.3} />
      </mesh>
      <LockPlate pinLength={pinLength} status={status} onKey={onKey} />
    </group>
  )
}

/** Frames the whole door, and never lets the lock get narrower than the screen allows. */
function LoginRig({ open }: { open: boolean }) {
  useFrame(({ camera, size, pointer }, delta) => {
    const dt = Math.min(delta, 0.05)
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    const tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2)
    const dist = Math.max(2.9 / (2 * tanH), 1.1 / (2 * tanH * aspect))
    cam.position.z = damp(cam.position.z, open ? 0.4 : dist, open ? 2.4 : 4, dt)
    cam.position.x = damp(cam.position.x, open ? 0 : pointer.x * 0.12, 3, dt)
    cam.position.y = damp(cam.position.y, 1.35 + (open ? 0 : pointer.y * 0.08), 3, dt)
    cam.lookAt(0, 1.35, -2)
  })
  return null
}

export function LoginScene({
  pinLength,
  status,
  onKey,
}: {
  pinLength: number
  status: LockStatus
  onKey: (k: LockKey) => void
}) {
  const open = status === 'open'
  return (
    <Canvas style={CANVAS_STYLE} dpr={[1, 1.5]} gl={GL} camera={{ position: [0, 1.35, 7], fov: 40 }}>
      <fog attach="fog" args={['#0c2029', 10, 26]} />
      <ambientLight intensity={1.5} color="#9fc4d6" />
      <directionalLight position={[2, 4, 6]} intensity={1.8} color="#ffe3b8" />
      <LoginRig open={open} />

      {/* floor + wall with a door-shaped hole */}
      <Box p={[0, -0.1, -2]} s={[30, 0.2, 30]} c="#6b4a32" />
      <Box p={[-4.7, 3, -0.1]} s={[8, 6, 0.3]} c={WALL} />
      <Box p={[4.7, 3, -0.1]} s={[8, 6, 0.3]} c={WALL} />
      <Box p={[0, 4.2, -0.1]} s={[1.4, 3.6, 0.3]} c={WALL} />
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

      <Door pinLength={pinLength} status={status} onKey={onKey} />
    </Canvas>
  )
}
