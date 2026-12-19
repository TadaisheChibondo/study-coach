import { useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Owl } from './Owl'
import { Bookshelf, Box, Lamp, Plant } from './parts'
import {
  AMBER,
  CANVAS_STYLE,
  CHALK,
  FONT_BODY,
  FONT_DISPLAY,
  GL,
  WALL,
  WOOD,
  damp,
  type V3,
} from './consts'
import { useCanvasTexture, useFontsReady, wrapLines } from './textures'
import type { Mood } from './mood'
import type { BoardId } from './types'

export interface RoomSceneProps {
  mood: Mood
  streak: number
  xp: number
  /** topic of the active lesson, or null when there isn't one */
  topic: string | null
  /** where the camera starts: a board it is returning from, 'entry' after login, or null */
  from: BoardId | 'entry' | null
  /** board the camera is currently flying into */
  focus: BoardId | null
  onBoard: (id: BoardId) => void
}

const WALL_Z = -2.45

const BOARD_LAYOUT: Record<
  BoardId,
  { pos: V3; size: [number, number]; tex: [number, number] }
> = {
  ask: { pos: [0, 3.5, WALL_Z], size: [3.4, 1.0], tex: [1428, 420] },
  lesson: { pos: [-0.95, 2.3, WALL_Z], size: [1.7, 1.05], tex: [714, 441] },
  progress: { pos: [0.95, 2.3, WALL_Z], size: [1.7, 1.05], tex: [714, 441] },
}

/* ---------------- camera ---------------- */

interface Pose {
  px: number
  py: number
  pz: number
  lx: number
  ly: number
  lz: number
}

function poseFor(target: BoardId | 'entry' | null, aspect: number, fov: number): Pose {
  const tanH = Math.tan(THREE.MathUtils.degToRad(fov) / 2)
  if (target && target !== 'entry') {
    const b = BOARD_LAYOUT[target]
    const dist = Math.max((b.size[1] * 1.3) / (2 * tanH), (b.size[0] * 1.2) / (2 * tanH * aspect))
    return { px: b.pos[0], py: b.pos[1], pz: WALL_Z + dist, lx: b.pos[0], ly: b.pos[1], lz: WALL_Z }
  }
  // Hub: fit the boards by width on phones, the whole wall by height on wide screens
  const dist = Math.max(4.6 / (2 * tanH), 3.9 / (2 * tanH * aspect))
  const k = target === 'entry' ? 0.55 : 1
  return { px: 0, py: 2.9, pz: WALL_Z + dist * k, lx: 0, ly: 2.0, lz: WALL_Z }
}

function RoomRig({ from, focus }: { from: RoomSceneProps['from']; focus: BoardId | null }) {
  const look = useRef(new THREE.Vector3())
  const ready = useRef(false)

  useFrame(({ camera, size, pointer }, delta) => {
    const dt = Math.min(delta, 0.05)
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    const goal = poseFor(focus, aspect, cam.fov)

    if (!ready.current) {
      const s = poseFor(from, aspect, cam.fov)
      cam.position.set(s.px, s.py, s.pz)
      look.current.set(s.lx, s.ly, s.lz)
      ready.current = true
    }

    const px = focus ? 0 : pointer.x * 0.35
    const py = focus ? 0 : pointer.y * 0.2
    const k = focus ? 3.2 : 2.4
    cam.position.x = damp(cam.position.x, goal.px + px, k, dt)
    cam.position.y = damp(cam.position.y, goal.py + py, k, dt)
    cam.position.z = damp(cam.position.z, goal.pz, k, dt)
    look.current.x = damp(look.current.x, goal.lx, k, dt)
    look.current.y = damp(look.current.y, goal.ly, k, dt)
    look.current.z = damp(look.current.z, goal.lz, k, dt)
    cam.lookAt(look.current)
  })
  return null
}

/* ---------------- board faces ---------------- */

function frame(ctx: CanvasRenderingContext2D, w: number, h: number, bg: string, line: string) {
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = line
  ctx.lineWidth = 6
  ctx.strokeRect(14, 14, w - 28, h - 28)
}

function drawAsk(ctx: CanvasRenderingContext2D, w: number, h: number) {
  frame(ctx, w, h, CHALK, 'rgba(223,239,242,0.18)')
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#eaf5f7'
  ctx.font = `700 ${h * 0.28}px ${FONT_DISPLAY}`
  ctx.fillText('Ask a question', w * 0.06, h * 0.4)
  ctx.fillStyle = AMBER
  ctx.font = `500 ${h * 0.12}px ${FONT_BODY}`
  ctx.fillText('Type it or snap a photo.', w * 0.06, h * 0.72)
}

function drawLesson(ctx: CanvasRenderingContext2D, w: number, h: number, topic: string | null) {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  if (topic) {
    frame(ctx, w, h, CHALK, 'rgba(223,239,242,0.18)')
    ctx.fillStyle = AMBER
    ctx.font = `500 ${h * 0.1}px ${FONT_BODY}`
    ctx.fillText('Continue lesson', w * 0.08, h * 0.2)
    ctx.fillStyle = '#eaf5f7'
    ctx.font = `700 ${h * 0.15}px ${FONT_DISPLAY}`
    const lines = wrapLines(ctx, topic, w * 0.84, 3)
    lines.forEach((l, i) => ctx.fillText(l, w * 0.08, h * (0.4 + i * 0.19)))
  } else {
    frame(ctx, w, h, '#17343e', 'rgba(223,239,242,0.08)')
    ctx.fillStyle = 'rgba(234,245,247,0.5)'
    ctx.font = `700 ${h * 0.16}px ${FONT_DISPLAY}`
    ctx.fillText('No lesson yet', w * 0.08, h * 0.42)
    ctx.font = `500 ${h * 0.095}px ${FONT_BODY}`
    ctx.fillText('Ask a question first.', w * 0.08, h * 0.62)
  }
}

function drawProgress(ctx: CanvasRenderingContext2D, w: number, h: number, streak: number, xp: number) {
  ctx.fillStyle = '#f6f8fa'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(239,111,108,0.45)'
  ctx.fillRect(w * 0.05, 0, 4, h)
  ctx.strokeStyle = 'rgba(15,23,42,0.12)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(w * 0.54, h * 0.2)
  ctx.lineTo(w * 0.54, h * 0.8)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const col = (cx: number, big: string, label: string) => {
    ctx.fillStyle = '#0f172a'
    ctx.font = `700 ${h * 0.3}px ${FONT_DISPLAY}`
    ctx.fillText(big, cx, h * 0.45)
    ctx.fillStyle = '#475569'
    ctx.font = `500 ${h * 0.1}px ${FONT_BODY}`
    ctx.fillText(label, cx, h * 0.74)
  }
  col(w * 0.3, String(streak), 'day streak')
  col(w * 0.76, String(xp), 'XP')
}

/* ---------------- boards ---------------- */

function Board({
  id,
  texture,
  interactive,
  pulse,
  onPick,
}: {
  id: BoardId
  texture: THREE.Texture
  interactive: boolean
  pulse: boolean
  onPick: (id: BoardId) => void
}) {
  const { pos, size } = BOARD_LAYOUT[id]
  const group = useRef<THREE.Group>(null)
  const frameMat = useRef<THREE.MeshStandardMaterial>(null)
  const hover = useRef(false)

  useEffect(
    () => () => {
      document.body.style.cursor = 'auto'
    },
    []
  )

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    if (group.current) {
      group.current.scale.setScalar(damp(group.current.scale.x, hover.current ? 1.04 : 1, 10, dt))
    }
    if (frameMat.current) {
      frameMat.current.emissiveIntensity = pulse ? 0.35 + 0.3 * Math.sin(state.clock.elapsedTime * 2.2) : 0
    }
  })

  return (
    <group
      ref={group}
      position={pos}
      onPointerOver={(e) => {
        if (!interactive) return
        e.stopPropagation()
        hover.current = true
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hover.current = false
        document.body.style.cursor = 'auto'
      }}
      onClick={(e) => {
        if (!interactive) return
        e.stopPropagation()
        onPick(id)
      }}
    >
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[size[0] + 0.14, size[1] + 0.14, 0.06]} />
        <meshStandardMaterial ref={frameMat} color={WOOD} roughness={0.8} emissive={AMBER} emissiveIntensity={0} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- room ---------------- */

function Room({ mood, streak, xp, topic, onBoard }: Pick<RoomSceneProps, 'mood' | 'streak' | 'xp' | 'topic' | 'onBoard'>) {
  const fonts = useFontsReady()
  const hasLesson = topic !== null

  const ask = useCanvasTexture(...BOARD_LAYOUT.ask.tex, drawAsk, `ask-${fonts}`)
  const lesson = useCanvasTexture(
    ...BOARD_LAYOUT.lesson.tex,
    (ctx, w, h) => drawLesson(ctx, w, h, topic),
    `lesson-${fonts}-${topic ?? ''}`
  )
  const progress = useCanvasTexture(
    ...BOARD_LAYOUT.progress.tex,
    (ctx, w, h) => drawProgress(ctx, w, h, streak, xp),
    `progress-${fonts}-${streak}-${xp}`
  )

  const grow = 0.6 + (Math.min(streak, 7) / 7) * 0.6

  return (
    <group>
      {/* shell: wide enough that landscape screens never see the edge */}
      <Box p={[0, -0.1, 0.5]} s={[14, 0.2, 6]} c="#8a5d3b" />
      <Box p={[0, 2.4, -2.6]} s={[14, 4.8, 0.2]} c={WALL} />
      <Box p={[0, 0.01, -0.6]} s={[3.6, 0.02, 2.4]} c="#cf6679" />

      {/* the three wall boards = the menu */}
      <Board id="ask" texture={ask} interactive pulse={!hasLesson} onPick={onBoard} />
      <Board id="lesson" texture={lesson} interactive={hasLesson} pulse={hasLesson} onPick={onBoard} />
      <Board id="progress" texture={progress} interactive={false} pulse={false} onPick={onBoard} />

      {/* desk + owl */}
      <Box p={[0, 0.85, -1.2]} s={[2.4, 0.12, 1.0]} c={WOOD} />
      {([[-1.1, -1.6], [1.1, -1.6], [-1.1, -0.8], [1.1, -0.8]] as const).map(([x, z]) => (
        <Box key={`${x}${z}`} p={[x, 0.4, z]} s={[0.1, 0.8, 0.1]} c="#a06f3f" />
      ))}
      <Box p={[0.85, 0.97, -1.3]} s={[0.5, 0.12, 0.36]} c="#ef6f6c" />
      <Box p={[0.87, 1.09, -1.3]} s={[0.44, 0.1, 0.32]} c={AMBER} r={[0, 0.2, 0]} />
      <Box p={[0.6, 0.92, -0.85]} s={[0.5, 0.02, 0.38]} c="#f6f8fa" r={[0, -0.25, 0]} />
      <Lamp position={[-0.9, 0.91, -1.4]} />
      <Owl mood={mood} position={[0, 0.91, -1.1]} scale={0.95} />

      {/* set dressing (wide screens only see these) */}
      <Plant position={[-2.0, 0, -1.4]} grow={grow} />
      <Bookshelf position={[4.75, 0, -2.2]} />
      <Box p={[-4.6, 2.4, -2.47]} s={[1.5, 1.6, 0.06]} c={WOOD} />
      <Box p={[-4.6, 2.4, -2.43]} s={[1.3, 1.4, 0.03]} c="#ffd08a" glow="#ffd08a" glowAmount={0.9} />
    </group>
  )
}

export function RoomScene({ mood, streak, xp, topic, from, focus, onBoard }: RoomSceneProps) {
  return (
    <Canvas style={CANVAS_STYLE} dpr={[1, 1.5]} gl={GL} camera={{ position: [0, 2.9, 7], fov: 45 }}>
      {/* Light levels: if the room looks too dark or bright, tune these two numbers */}
      <ambientLight intensity={1.6} color="#9fc4d6" />
      <directionalLight position={[3, 5, 4]} intensity={2.2} color="#ffe3b8" />
      <RoomRig from={from} focus={focus} />
      <Room mood={mood} streak={streak} xp={xp} topic={topic} onBoard={onBoard} />
    </Canvas>
  )
}
