import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Mood } from './mood'

type V3 = [number, number, number]

const BODY = '#8c9cff'
const BODY_DARK = '#6a79e8'
const BELLY = '#fff0d4'
const BEAK = '#ffb547'
const PUPIL = '#18202f'
const CHEEK = '#ff9fae'

const damp = THREE.MathUtils.damp

/**
 * Procedural study-owl. No model files: it's spheres and cones, animated by mood.
 * Body origin sits at the feet, so position it on whatever surface it stands on.
 */
export function Owl({
  mood,
  position = [0, 0, 0],
  scale = 1,
}: {
  mood: Mood
  position?: V3
  scale?: number
}) {
  const body = useRef<THREE.Group>(null)
  const wingL = useRef<THREE.Group>(null)
  const wingR = useRef<THREE.Group>(null)
  const eyeL = useRef<THREE.Group>(null)
  const eyeR = useRef<THREE.Group>(null)
  const pupilL = useRef<THREE.Group>(null)
  const pupilR = useRef<THREE.Group>(null)
  const dots = useRef<THREE.Group>(null)
  const blinkAt = useRef(2.5)
  const hopStart = useRef(-10)
  const lastMood = useRef<Mood>(mood)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const happy = mood === 'happy'
    const thinking = mood === 'thinking'
    const oops = mood === 'oops'

    if (lastMood.current !== mood) {
      lastMood.current = mood
      if (happy) hopStart.current = t
    }

    // Body: idle bob, hop when happy, tilt when thinking / oops, turn toward pointer
    if (body.current) {
      const age = t - hopStart.current
      const hop =
        happy && age < 2.4
          ? Math.abs(Math.sin(age * 8)) * 0.22 * Math.max(0, 1 - age / 2.4)
          : 0
      body.current.position.y = 0.55 + Math.sin(t * 1.6) * 0.03 + hop

      const tilt = thinking
        ? 0.14 + Math.sin(t * 1.3) * 0.05
        : oops
          ? -0.16
          : Math.sin(t * 0.7) * 0.03
      body.current.rotation.z = damp(body.current.rotation.z, tilt, 5, dt)
      body.current.rotation.y = damp(body.current.rotation.y, state.pointer.x * 0.35, 4, dt)
    }

    // Wings
    const wing = happy ? 0.5 + Math.sin(t * 20) * 0.45 : oops ? 0.04 : 0.12 + Math.sin(t * 1.6) * 0.03
    if (wingL.current) wingL.current.rotation.z = damp(wingL.current.rotation.z, -wing, 12, dt)
    if (wingR.current) wingR.current.rotation.z = damp(wingR.current.rotation.z, wing, 12, dt)

    // Eyes: blink, squint when happy
    const blinking = t > blinkAt.current && t < blinkAt.current + 0.12
    if (t >= blinkAt.current + 0.12) blinkAt.current = t + 2 + Math.random() * 3
    const open = blinking ? 0.06 : happy ? 0.4 : oops ? 0.75 : 1
    if (eyeL.current) eyeL.current.scale.y = damp(eyeL.current.scale.y, open, 30, dt)
    if (eyeR.current) eyeR.current.scale.y = damp(eyeR.current.scale.y, open, 30, dt)

    // Pupils follow the pointer; look up and away when thinking
    const px = thinking ? 0.035 : state.pointer.x * 0.045
    const py = thinking ? 0.045 : state.pointer.y * 0.035
    for (const p of [pupilL.current, pupilR.current]) {
      if (!p) continue
      p.position.x = damp(p.position.x, px, 8, dt)
      p.position.y = damp(p.position.y, py, 8, dt)
    }

    // Thinking dots orbit the head
    if (dots.current) {
      dots.current.visible = thinking
      dots.current.rotation.y = t * 2.2
    }
  })

  return (
    <group position={position} scale={scale}>
      <group ref={body} position={[0, 0.55, 0]}>
        {/* main body */}
        <mesh scale={[1, 1.08, 0.95]}>
          <sphereGeometry args={[0.5, 32, 24]} />
          <meshStandardMaterial color={BODY} roughness={0.85} />
        </mesh>

        {/* ear tufts */}
        <mesh position={[-0.28, 0.5, 0.02]} rotation={[0, 0, 0.35]}>
          <coneGeometry args={[0.1, 0.28, 16]} />
          <meshStandardMaterial color={BODY_DARK} roughness={0.85} />
        </mesh>
        <mesh position={[0.28, 0.5, 0.02]} rotation={[0, 0, -0.35]}>
          <coneGeometry args={[0.1, 0.28, 16]} />
          <meshStandardMaterial color={BODY_DARK} roughness={0.85} />
        </mesh>

        {/* belly */}
        <mesh position={[0, -0.18, 0.3]} scale={[1, 1.1, 0.55]}>
          <sphereGeometry args={[0.38, 32, 24]} />
          <meshStandardMaterial color={BELLY} roughness={0.9} />
        </mesh>

        {/* eyes */}
        {([-1, 1] as const).map((side) => (
          <group
            key={side}
            ref={side === -1 ? eyeL : eyeR}
            position={[side * 0.2, 0.14, 0.4]}
          >
            <mesh scale={[1, 1, 0.5]}>
              <sphereGeometry args={[0.15, 24, 16]} />
              <meshStandardMaterial color="#ffffff" roughness={0.4} />
            </mesh>
            <group ref={side === -1 ? pupilL : pupilR} position={[0, 0, 0.07]}>
              <mesh>
                <sphereGeometry args={[0.075, 16, 12]} />
                <meshStandardMaterial color={PUPIL} roughness={0.3} />
              </mesh>
              <mesh position={[0.025, 0.03, 0.055]}>
                <sphereGeometry args={[0.022, 8, 8]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            </group>
          </group>
        ))}

        {/* beak */}
        <mesh position={[0, 0.0, 0.46]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.07, 0.14, 16]} />
          <meshStandardMaterial color={BEAK} roughness={0.6} />
        </mesh>

        {/* cheeks */}
        {([-1, 1] as const).map((side) => (
          <mesh key={side} position={[side * 0.34, -0.04, 0.33]} scale={[1, 0.7, 0.4]}>
            <sphereGeometry args={[0.06, 12, 8]} />
            <meshStandardMaterial color={CHEEK} roughness={0.9} />
          </mesh>
        ))}

        {/* wings (pivot at shoulder) */}
        <group ref={wingL} position={[-0.5, 0.05, 0]}>
          <mesh position={[-0.04, -0.2, 0]} scale={[0.35, 1, 0.7]}>
            <sphereGeometry args={[0.22, 16, 12]} />
            <meshStandardMaterial color={BODY_DARK} roughness={0.85} />
          </mesh>
        </group>
        <group ref={wingR} position={[0.5, 0.05, 0]}>
          <mesh position={[0.04, -0.2, 0]} scale={[0.35, 1, 0.7]}>
            <sphereGeometry args={[0.22, 16, 12]} />
            <meshStandardMaterial color={BODY_DARK} roughness={0.85} />
          </mesh>
        </group>

        {/* feet */}
        {([-1, 1] as const).map((side) => (
          <mesh key={side} position={[side * 0.15, -0.53, 0.18]} scale={[1, 0.4, 1.4]}>
            <sphereGeometry args={[0.07, 12, 8]} />
            <meshStandardMaterial color={BEAK} roughness={0.7} />
          </mesh>
        ))}

        {/* thinking dots */}
        <group ref={dots} position={[0, 0.78, 0]} visible={false}>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 0.3, Math.sin(i * 1.7) * 0.05, Math.sin(a) * 0.3]}>
                <sphereGeometry args={[0.045, 12, 8]} />
                <meshBasicMaterial color={BEAK} />
              </mesh>
            )
          })}
        </group>
      </group>
    </group>
  )
}
