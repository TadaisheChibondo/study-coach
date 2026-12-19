import { Component, lazy, Suspense, type ReactNode } from 'react'
import type { Mood } from './mood'
import type { RoomSceneProps } from './RoomScene'
import type { LockKey, LockStatus } from './types'

// three.js lives in its own chunks, only fetched when 3D is on.
const LoginScene = lazy(() => import('./LoginScene').then((m) => ({ default: m.LoginScene })))
const RoomScene = lazy(() => import('./RoomScene').then((m) => ({ default: m.RoomScene })))
const DockScene = lazy(() => import('./DockScene').then((m) => ({ default: m.DockScene })))

/** If WebGL dies mid-session, the scene disappears and the app keeps working. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Safe({ children }: { children: ReactNode }) {
  return (
    <SceneBoundary>
      <Suspense fallback={null}>{children}</Suspense>
    </SceneBoundary>
  )
}

/** Full-bleed door with the PIN lock on it. Parent must be `relative` with a height. */
export function LoginHero(props: {
  pinLength: number
  status: LockStatus
  onKey: (k: LockKey) => void
}) {
  return (
    <div className="absolute inset-0">
      <Safe>
        <LoginScene {...props} />
      </Safe>
    </div>
  )
}

/** Full-bleed room with the wall boards. Parent must be `relative` with a height. */
export function RoomHub(props: RoomSceneProps) {
  return (
    <div className="absolute inset-0">
      <Safe>
        <RoomScene {...props} />
      </Safe>
    </div>
  )
}

const LINES: Partial<Record<Mood, string>> = {
  thinking: 'Working through it…',
  happy: 'Nice work.',
  oops: 'Not quite.',
}

export function CoachDock({ mood }: { mood: Mood }) {
  const line = LINES[mood]
  return (
    <div
      className="pointer-events-none fixed bottom-3 right-3 z-20 flex flex-col items-end gap-1"
      aria-hidden="true"
    >
      <div
        className={`rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-lg transition-opacity duration-300 ${
          line ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {line ?? '\u00a0'}
      </div>
      <div className="h-24 w-24 sm:h-32 sm:w-32">
        <Safe>
          <DockScene mood={mood} />
        </Safe>
      </div>
    </div>
  )
}
