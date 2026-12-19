import { useEffect, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ArrowLeft } from 'lucide-react'
import * as THREE from 'three'
import { Owl } from './Owl'
import { Bookshelf, Box, Lamp, Plant } from './parts'
import {
  AMBER,
  CANVAS_STYLE,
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
  /** zoom camera back out to the room center */
  onBack?: () => void
  /** React UI shown when zoomed onto each of the 3 walls */
  askContent?: ReactNode
  lessonContent?: ReactNode
  progressContent?: ReactNode
}

const BACK_WALL_Z = -2.45
const SIDE_WALL_X = 5.45

interface BoardSpec {
  pos: V3
  rot: V3
  normal: V3
  size: [number, number]
  tex: [number, number]
  yaw: number
  title: string
}

const BOARD_LAYOUT: Record<BoardId, BoardSpec> = {
  // Center (back) wall: Ask a question
  ask: {
    pos: [0, 2.95, BACK_WALL_Z],
    rot: [0, 0, 0],
    normal: [0, 0, 1],
    size: [3.6, 2.35],
    tex: [1440, 940],
    yaw: 0,
    title: 'Center Wall · Ask a Question',
  },
  // Left wall: Active lesson & practice
  lesson: {
    pos: [-SIDE_WALL_X, 2.65, 0.4],
    rot: [0, Math.PI / 2, 0],
    normal: [1, 0, 0],
    size: [3.6, 2.35],
    tex: [1440, 940],
    yaw: -1.2,
    title: 'Left Wall · Lesson & Practice',
  },
  // Right wall: Progress & score
  progress: {
    pos: [SIDE_WALL_X, 2.65, 0.4],
    rot: [0, -Math.PI / 2, 0],
    normal: [-1, 0, 0],
    size: [3.4, 2.2],
    tex: [1360, 880],
    yaw: 1.2,
    title: 'Right Wall · Your Progress',
  },
}

/* ---------------- camera (stays strictly inside the room) ---------------- */

interface Pose {
  px: number
  py: number
  pz: number
  lx: number
  ly: number
  lz: number
}

function poseForBoard(target: BoardId, aspect: number, fov: number): Pose {
  const b = BOARD_LAYOUT[target]
  const narrow = aspect < 0.75
  const effectiveFov = narrow ? 75 : fov
  const tanH = Math.tan(THREE.MathUtils.degToRad(effectiveFov) / 2)
  const rawDist = Math.max(
    (b.size[1] * 1.2) / (2 * tanH),
    (b.size[0] * 1.15) / (2 * tanH * aspect)
  )
  // Stay comfortably inside the room walls
  const dist = THREE.MathUtils.clamp(rawDist, 2.8, narrow ? 6.2 : 4.4)
  return {
    px: b.pos[0] + b.normal[0] * dist,
    py: b.pos[1] + b.normal[1] * dist,
    pz: b.pos[2] + b.normal[2] * dist,
    lx: b.pos[0],
    ly: b.pos[1],
    lz: b.pos[2],
  }
}

function RoomRig({ from, focus }: { from: RoomSceneProps['from']; focus: BoardId | null }) {
  const look = useRef(new THREE.Vector3(0, 2.4, BACK_WALL_Z))
  const ready = useRef(false)
  const { gl } = useThree()

  // Camera stands inside the room at (0, 2.55, zoomZ) and pans its view left/right
  const view = useRef({ yaw: 0, pitch: 0.02, zoomZ: 2.5 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchDistance = useRef<number | null>(null)
  const focusRef = useRef(focus)

  // Remember which wall you were facing when you step back to the room
  useEffect(() => {
    if (focus) {
      view.current.yaw = BOARD_LAYOUT[focus].yaw
      view.current.pitch = 0.02
    }
    focusRef.current = focus
  }, [focus])

  useEffect(() => {
    const canvas = gl.domElement

    const pointerDistance = () => {
      const values = [...pointers.current.values()]
      if (values.length < 2) return null
      return Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y)
    }

    const onPointerDown = (event: PointerEvent) => {
      if (focusRef.current) return
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
      pinchDistance.current = pointerDistance()
    }

    const onPointerMove = (event: PointerEvent) => {
      if (focusRef.current || !pointers.current.has(event.pointerId)) return
      const previous = pointers.current.get(event.pointerId)!
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

      if (pointers.current.size >= 2) {
        const nextDistance = pointerDistance()
        if (nextDistance !== null && pinchDistance.current !== null) {
          const delta = (pinchDistance.current - nextDistance) * 0.008
          view.current.zoomZ = THREE.MathUtils.clamp(view.current.zoomZ + delta, 1.2, 3.2)
        }
        pinchDistance.current = nextDistance
        return
      }

      const dx = event.clientX - previous.x
      const dy = event.clientY - previous.y
      // Pan smoothly across Left (-1.35 rad), Center (0), and Right (+1.35 rad) walls
      view.current.yaw = THREE.MathUtils.clamp(view.current.yaw - dx * 0.0045, -1.35, 1.35)
      view.current.pitch = THREE.MathUtils.clamp(view.current.pitch + dy * 0.003, -0.28, 0.32)
    }

    const onPointerUp = (event: PointerEvent) => {
      pointers.current.delete(event.pointerId)
      pinchDistance.current = pointerDistance()
      if (pointers.current.size < 2) pinchDistance.current = null
    }

    const onWheel = (event: WheelEvent) => {
      if (focusRef.current) return
      event.preventDefault()
      view.current.zoomZ = THREE.MathUtils.clamp(
        view.current.zoomZ + event.deltaY * 0.003,
        1.2,
        3.2
      )
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [gl])

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.05)
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    const narrow = aspect < 0.75
    const targetFov = narrow ? 75 : 50
    if (cam.fov !== targetFov) {
      cam.fov = targetFov
      cam.updateProjectionMatrix()
    }

    if (!ready.current) {
      if (from && from !== 'entry') {
        const s = poseForBoard(from, aspect, cam.fov)
        cam.position.set(s.px, s.py, s.pz)
        look.current.set(s.lx, s.ly, s.lz)
        view.current.yaw = BOARD_LAYOUT[from].yaw
      } else {
        cam.position.set(0, 2.55, narrow ? 4.2 : from === 'entry' ? 1.4 : view.current.zoomZ)
        look.current.set(0, 2.45, BACK_WALL_Z)
      }
      ready.current = true
    }

    if (focus) {
      const goal = poseForBoard(focus, aspect, cam.fov)
      const k = 4.5
      cam.position.x = damp(cam.position.x, goal.px, k, dt)
      cam.position.y = damp(cam.position.y, goal.py, k, dt)
      cam.position.z = damp(cam.position.z, goal.pz, k, dt)
      look.current.x = damp(look.current.x, goal.lx, k, dt)
      look.current.y = damp(look.current.y, goal.ly, k, dt)
      look.current.z = damp(look.current.z, goal.lz, k, dt)
    } else {
      const { yaw, pitch, zoomZ } = view.current
      const camX = 0
      const camY = 2.55
      const camZ = narrow ? Math.max(zoomZ, 4.2) : zoomZ

      const lookX = camX + Math.sin(yaw) * Math.cos(pitch) * 4.5
      const lookY = camY + Math.sin(pitch) * 4.5
      const lookZ = camZ - Math.cos(yaw) * Math.cos(pitch) * 4.5

      cam.position.x = damp(cam.position.x, camX, 4, dt)
      cam.position.y = damp(cam.position.y, camY, 4, dt)
      cam.position.z = damp(cam.position.z, camZ, 4, dt)
      look.current.x = damp(look.current.x, lookX, 5, dt)
      look.current.y = damp(look.current.y, lookY, 5, dt)
      look.current.z = damp(look.current.z, lookZ, 5, dt)
    }

    cam.lookAt(look.current)
  })

  return null
}

/* ---------------- whiteboard faces (crisp black text on white) ---------------- */

function whiteboardFrame(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 10
  ctx.strokeRect(20, 20, w - 40, h - 40)
}

function drawActionPill(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
  ctx.font = `700 44px ${FONT_BODY}`
  const padX = 36
  const pillW = ctx.measureText(text).width + padX * 2
  const pillH = 84
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  ctx.roundRect(x, y - pillH / 2, pillW, pillH, 42)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y)
}

function drawAsk(ctx: CanvasRenderingContext2D, w: number, h: number) {
  whiteboardFrame(ctx, w, h)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#334155'
  ctx.font = `700 ${h * 0.055}px ${FONT_BODY}`
  ctx.fillText('CENTER WALL', w * 0.08, h * 0.16)

  ctx.fillStyle = '#000000'
  ctx.font = `700 ${h * 0.135}px ${FONT_DISPLAY}`
  ctx.fillText('Ask a question', w * 0.08, h * 0.36)

  ctx.fillStyle = '#1e293b'
  ctx.font = `500 ${h * 0.07}px ${FONT_BODY}`
  ctx.fillText('Type a question, pick a subject, or snap a photo.', w * 0.08, h * 0.55)

  drawActionPill(ctx, w * 0.08, h * 0.78, 'Tap to Ask or Upload Photo →')
}

function drawLesson(ctx: CanvasRenderingContext2D, w: number, h: number, topic: string | null) {
  whiteboardFrame(ctx, w, h)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#334155'
  ctx.font = `700 ${h * 0.055}px ${FONT_BODY}`
  ctx.fillText('LEFT WALL · LESSON & PRACTICE', w * 0.08, h * 0.16)

  if (topic) {
    ctx.fillStyle = '#000000'
    ctx.font = `700 ${h * 0.11}px ${FONT_DISPLAY}`
    const lines = wrapLines(ctx, topic, w * 0.84, 3)
    lines.forEach((l, i) => ctx.fillText(l, w * 0.08, h * (0.36 + i * 0.14)))
    drawActionPill(ctx, w * 0.08, h * 0.82, 'Tap to Open Lesson →')
  } else {
    ctx.fillStyle = '#000000'
    ctx.font = `700 ${h * 0.12}px ${FONT_DISPLAY}`
    ctx.fillText('No active lesson yet', w * 0.08, h * 0.38)

    ctx.fillStyle = '#1e293b'
    ctx.font = `500 ${h * 0.068}px ${FONT_BODY}`
    ctx.fillText('Ask a question on the center wall to start.', w * 0.08, h * 0.56)

    drawActionPill(ctx, w * 0.08, h * 0.78, 'Tap to View →')
  }
}

function drawProgress(ctx: CanvasRenderingContext2D, w: number, h: number, streak: number, xp: number) {
  whiteboardFrame(ctx, w, h)
  ctx.fillStyle = '#ef6f6c'
  ctx.fillRect(w * 0.055, 28, 8, h - 56)

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#334155'
  ctx.font = `700 ${h * 0.06}px ${FONT_BODY}`
  ctx.fillText('RIGHT WALL · YOUR PROGRESS', w * 0.1, h * 0.16)

  ctx.strokeStyle = '#cbd5e1'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(w * 0.52, h * 0.28)
  ctx.lineTo(w * 0.52, h * 0.78)
  ctx.stroke()

  ctx.textAlign = 'center'
  const col = (cx: number, big: string, label: string) => {
    ctx.fillStyle = '#000000'
    ctx.font = `700 ${h * 0.24}px ${FONT_DISPLAY}`
    ctx.fillText(big, cx, h * 0.49)
    ctx.fillStyle = '#1e293b'
    ctx.font = `600 ${h * 0.072}px ${FONT_BODY}`
    ctx.fillText(label, cx, h * 0.72)
  }
  col(w * 0.3, String(streak), 'day streak')
  col(w * 0.75, String(xp), 'total XP')

  ctx.fillStyle = '#000000'
  ctx.font = `600 ${h * 0.055}px ${FONT_BODY}`
  ctx.fillText('Tap board for details →', w * 0.52, h * 0.89)
}

/* ---------------- 3D wall board mesh ---------------- */

function Board({
  id,
  texture,
  interactive,
  pulse,
  isFocused,
  onPick,
}: {
  id: BoardId
  texture: THREE.Texture
  interactive: boolean
  pulse: boolean
  isFocused: boolean
  onPick: (id: BoardId) => void
}) {
  const { pos, rot, size } = BOARD_LAYOUT[id]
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
      const targetScale = !isFocused && hover.current ? 1.02 : 1
      group.current.scale.setScalar(damp(group.current.scale.x, targetScale, 10, dt))
    }
    if (frameMat.current) {
      frameMat.current.emissiveIntensity =
        pulse && !isFocused ? 0.3 + 0.25 * Math.sin(state.clock.elapsedTime * 2.2) : 0
    }
  })

  return (
    <group
      ref={group}
      position={pos}
      rotation={rot}
      onPointerOver={(e) => {
        if (!interactive || isFocused) return
        e.stopPropagation()
        hover.current = true
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        hover.current = false
        document.body.style.cursor = 'auto'
      }}
      onClick={(e) => {
        if (!interactive || isFocused || e.delta > 10) return
        e.stopPropagation()
        onPick(id)
      }}
    >
      {/* Wooden frame */}
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[size[0] + 0.16, size[1] + 0.16, 0.06]} />
        <meshStandardMaterial
          ref={frameMat}
          color={WOOD}
          roughness={0.8}
          emissive={AMBER}
          emissiveIntensity={0}
        />
      </mesh>

      {/* Whiteboard face */}
      <mesh position={[0, 0, 0.06]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ---------------- room ---------------- */

function Room({
  mood,
  streak,
  xp,
  topic,
  focus,
  onBoard,
}: Pick<RoomSceneProps, 'mood' | 'streak' | 'xp' | 'topic' | 'focus' | 'onBoard'>) {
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
      {/* Room shell: 3 walls surrounding the study desk */}
      <Box p={[0, -0.1, 0.6]} s={[11.4, 0.2, 6.6]} c="#8a5d3b" />
      <Box p={[0, 2.4, -2.6]} s={[11.4, 4.8, 0.2]} c={WALL} />
      <Box p={[-5.6, 2.4, 0.6]} s={[0.2, 4.8, 6.4]} c="#27535f" />
      <Box p={[5.6, 2.4, 0.6]} s={[0.2, 4.8, 6.4]} c="#27535f" />
      <Box p={[0, 0.01, -0.4]} s={[3.8, 0.02, 2.6]} c="#cf6679" />

      {/* All 3 walls are clickable whiteboards */}
      <Board
        id="ask"
        texture={ask}
        interactive
        pulse={!hasLesson}
        isFocused={focus === 'ask'}
        onPick={onBoard}
      />
      <Board
        id="lesson"
        texture={lesson}
        interactive
        pulse={hasLesson}
        isFocused={focus === 'lesson'}
        onPick={onBoard}
      />
      <Board
        id="progress"
        texture={progress}
        interactive
        pulse={false}
        isFocused={focus === 'progress'}
        onPick={onBoard}
      />

      {/* Desk + owl */}
      <Box p={[0, 0.85, -1.2]} s={[2.4, 0.12, 1.0]} c={WOOD} />
      {([[-1.1, -1.6], [1.1, -1.6], [-1.1, -0.8], [1.1, -0.8]] as const).map(([x, z]) => (
        <Box key={`${x}${z}`} p={[x, 0.4, z]} s={[0.1, 0.8, 0.1]} c="#a06f3f" />
      ))}
      <Box p={[0.85, 0.97, -1.3]} s={[0.5, 0.12, 0.36]} c="#ef6f6c" />
      <Box p={[0.87, 1.09, -1.3]} s={[0.44, 0.1, 0.32]} c={AMBER} r={[0, 0.2, 0]} />
      <Box p={[0.6, 0.92, -0.85]} s={[0.5, 0.02, 0.38]} c="#f6f8fa" r={[0, -0.25, 0]} />
      <Lamp position={[-0.9, 0.91, -1.4]} />
      <Owl mood={mood} position={[0, 0.91, -1.1]} scale={0.95} />

      {/* Set dressing */}
      <Plant position={[-2.2, 0, -1.4]} grow={grow} />
      <Bookshelf position={[4.1, 0, -2.2]} />
      <Box p={[-3.9, 2.4, -2.47]} s={[1.5, 1.6, 0.06]} c={WOOD} />
      <Box p={[-3.9, 2.4, -2.43]} s={[1.3, 1.4, 0.03]} c="#ffd08a" glow="#ffd08a" glowAmount={0.9} />
    </group>
  )
}

export function RoomScene({
  mood,
  streak,
  xp,
  topic,
  from,
  focus,
  onBoard,
  onBack,
  askContent,
  lessonContent,
  progressContent,
}: RoomSceneProps) {
  const activeContent =
    focus === 'ask'
      ? askContent
      : focus === 'lesson'
        ? lessonContent
        : focus === 'progress'
          ? progressContent
          : null

  return (
    <>
      <Canvas
        style={{ ...CANVAS_STYLE, touchAction: 'none' }}
        dpr={[1, 1.5]}
        gl={GL}
        camera={{ position: [0, 2.55, 2.5], fov: 50 }}
      >
        <ambientLight intensity={1.7} color="#b8d6e3" />
        <directionalLight position={[3, 5, 4]} intensity={2.2} color="#ffe3b8" />
        <RoomRig from={from} focus={focus} />
        <Room
          mood={mood}
          streak={streak}
          xp={xp}
          topic={topic}
          focus={focus}
          onBoard={onBoard}
        />
      </Canvas>

      {/* Focused wall whiteboard: native DOM so typing, scrolling, and photo uploads always work */}
      {focus && activeContent && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-3 pb-16 sm:p-6 sm:pb-20 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-2xl max-h-full flex flex-col rounded-2xl bg-white text-black shadow-2xl border-4 border-[#a06f3f] overflow-hidden">
            {/* Whiteboard header bar */}
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-100 border-b border-slate-300 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-black">
                {BOARD_LAYOUT[focus].title}
              </span>
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Room
                </button>
              )}
            </div>

            {/* Scrollable whiteboard content */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 text-black">
              {activeContent}
            </div>
          </div>
        </div>
      )}

      {/* Bottom wall switcher */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex max-w-[calc(100%-1rem)] items-center gap-0.5 sm:gap-1.5 rounded-full bg-white/95 border border-slate-300 px-1 sm:px-2 py-1.5 shadow-md backdrop-blur">
        {focus && onBack && (
          <button
            type="button"
            onClick={onBack}
            className="px-1.5 sm:px-3 py-1 rounded-full bg-black text-white text-[10px] sm:text-xs font-semibold cursor-pointer shrink-0"
          >
            ← Room
          </button>
        )}
        <button
          type="button"
          onClick={() => onBoard('lesson')}
          className={`px-1.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            focus === 'lesson' ? 'bg-indigo-600 text-white' : 'text-black hover:bg-slate-200'
          }`}
        >
          <span className="sm:hidden">Lesson</span>
          <span className="hidden sm:inline">Left · Lesson</span>
        </button>
        <button
          type="button"
          onClick={() => onBoard('ask')}
          className={`px-1.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            focus === 'ask' ? 'bg-indigo-600 text-white' : 'text-black hover:bg-slate-200'
          }`}
        >
          <span className="sm:hidden">Ask</span>
          <span className="hidden sm:inline">Center · Ask</span>
        </button>
        <button
          type="button"
          onClick={() => onBoard('progress')}
          className={`px-1.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
            focus === 'progress' ? 'bg-indigo-600 text-white' : 'text-black hover:bg-slate-200'
          }`}
        >
          <span className="sm:hidden">Progress</span>
          <span className="hidden sm:inline">Right · Progress</span>
        </button>
      </div>
    </>
  )
}