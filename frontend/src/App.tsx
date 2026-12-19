import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Flame,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { fetchMe, solveQuestion } from './api'
import { AdminDashboard } from './components/AdminDashboard'
import { PinLogin } from './components/PinLogin'
import { PracticeLoop } from './components/PracticeLoop'
import { QuestionInput } from './components/QuestionInput'
import { RoomMenu } from './components/RoomMenu'
import { TutorCard } from './components/TutorCard'
import { CoachDock, RoomHub } from './scene/Scene3D'
import type { Mood } from './scene/mood'
import type { BoardId } from './scene/types'
import { useFx } from './scene/useFx'
import type { SolveResponse, UserProfile } from './types'

const STORAGE_KEY = 'study_coach_pin'

type View = 'room' | 'ask' | 'lesson'

export default function App() {
  const fx = useFx()
  const [pin, setPin] = useState<string | null>(() =>
    sessionStorage.getItem(STORAGE_KEY)
  )
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [booting, setBooting] = useState(Boolean(pin))
  const [adminView, setAdminView] = useState<'dashboard' | 'study'>(() =>
    window.location.pathname.startsWith('/dashboard') ? 'dashboard' : 'dashboard'
  )

  const [activeSubject, setActiveSubject] = useState('Mathematics')
  const [session, setSession] = useState<SolveResponse | null>(null)
  const [solving, setSolving] = useState(false)
  const [solveError, setSolveError] = useState<string | null>(null)

  // 2D fallback navigation (used only when 3D is toggled off)
  const [view, setView] = useState<View>('room')

  // 3D room camera state: null = room hub, BoardId = zoomed onto that wall
  const [roomFrom, setRoomFrom] = useState<BoardId | 'entry' | null>(null)
  const [focus, setFocus] = useState<BoardId | null>(null)

  // Coach mood: set it, optionally auto-return to idle after resetMs
  const [mood, setMoodState] = useState<Mood>('idle')
  const moodTimer = useRef<number | undefined>(undefined)
  const setMood = useCallback((next: Mood, resetMs?: number) => {
    window.clearTimeout(moodTimer.current)
    setMoodState(next)
    if (resetMs) {
      moodTimer.current = window.setTimeout(() => setMoodState('idle'), resetMs)
    }
  }, [])

  useEffect(() => {
    if (!pin) {
      setBooting(false)
      return
    }
    fetchMe(pin)
      .then((me) => {
        setProfile(me)
        if (me.role === 'admin') {
          setAdminView('dashboard')
        }
      })
      .catch(() => {
        sessionStorage.removeItem(STORAGE_KEY)
        setPin(null)
        setProfile(null)
      })
      .finally(() => setBooting(false))
  }, [pin])

  async function handleLogin(enteredPin: string, onVerified?: () => void) {
    const me = await fetchMe(enteredPin)
    onVerified?.()
    if (fx.enabled) await new Promise((r) => setTimeout(r, 1300))
    sessionStorage.setItem(STORAGE_KEY, enteredPin)
    setPin(enteredPin)
    setProfile(me)
    setView('room')
    setFocus(null)
    setRoomFrom(fx.enabled ? 'entry' : null)
    if (me.role === 'admin') {
      setAdminView('dashboard')
      window.history.replaceState({}, '', '/dashboard')
    } else if (window.location.pathname.startsWith('/dashboard')) {
      window.history.replaceState({}, '', '/')
    }
  }

  function handleLogout() {
    sessionStorage.removeItem(STORAGE_KEY)
    setPin(null)
    setProfile(null)
    setSession(null)
    setSolveError(null)
    setView('room')
    setFocus(null)
    setRoomFrom(null)
    setMood('idle')
    window.history.replaceState({}, '', '/')
  }

  function toggleAdminView() {
    const next = adminView === 'dashboard' ? 'study' : 'dashboard'
    setAdminView(next)
    window.history.replaceState({}, '', next === 'dashboard' ? '/dashboard' : '/')
  }

  /** Tapping any of the 3 wall boards smoothly flies the camera straight to it. */
  function handleBoard(id: BoardId) {
    setRoomFrom(id)
    setFocus(id)
  }

  function handleBackToRoom() {
    setFocus(null)
  }

  function goRoom2d() {
    setRoomFrom(view === 'lesson' ? 'lesson' : 'ask')
    setView('room')
  }

  async function handleSolve(payload: {
    subject: string
    question_text: string
    question_latex?: string | null
    sympy_expr?: string | null
    variable?: string
    input_mode: 'text' | 'image'
  }) {
    if (!pin) return
    setSolving(true)
    setSolveError(null)
    setActiveSubject(payload.subject)
    setMood('thinking')
    try {
      const res = await solveQuestion(pin, payload)
      setSession(res)
      if (fx.enabled) {
        setFocus('lesson') // Fly camera to the Left Wall
      } else {
        setView('lesson')
      }
      setMood('happy', 2200)
    } catch (err) {
      setSolveError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while solving. Please try again.'
      )
      setMood('oops', 3000)
    } finally {
      setSolving(false)
    }
  }

  function handleStatsUpdate(totalXp: number, currentStreak: number) {
    setProfile((prev) =>
      prev
        ? { ...prev, total_xp: totalXp, current_streak: currentStreak }
        : prev
    )
  }

  if (booting) {
    return (
      <div className="room min-h-dvh flex items-center justify-center text-white/70 text-sm">
        Loading your study space...
      </div>
    )
  }

  if (!pin || !profile) {
    return (
      <PinLogin
        enabled3d={fx.enabled}
        canToggle3d={fx.supported}
        onToggle3d={fx.toggle}
        onLogin={handleLogin}
      />
    )
  }

  const isDashboardMode = profile.role === 'admin' && adminView === 'dashboard'
  const dark = !isDashboardMode
  const firstName = profile.display_name.split(' ')[0]
  const streak = profile.current_streak ?? 0
  const xp = profile.total_xp ?? 0
  const topic = session?.topic ?? null
  const hub3d = dark && fx.enabled
  const showDock = false

  // Center Wall: Question input + error banner
  const askWallContent = (
    <div className="space-y-3 text-black">
      {solveError && (
        <div className="rounded-lg bg-rose-50 border border-rose-300 p-2.5 text-xs font-medium text-rose-900">
          {solveError}
        </div>
      )}
      <QuestionInput pin={pin} solving={solving} onSolve={handleSolve} />
    </div>
  )

  // Left Wall: Active lesson & practice (or clean empty state)
  const lessonWallContent = session ? (
    <div className="space-y-4 text-black">
      <div className="flex items-center justify-between border-b border-slate-200 pb-2">
        <span className="text-xs font-bold uppercase tracking-wider text-black">
          Active Lesson
        </span>
        <button
          type="button"
          onClick={() => {
            setSession(null)
            setFocus('ask')
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-black hover:underline cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New question
        </button>
      </div>

      <TutorCard subject={activeSubject} session={session} />

      <PracticeLoop
        key={session.session_id}
        pin={pin}
        sessionId={session.session_id}
        subject={activeSubject}
        questions={session.practice_questions}
        onStatsUpdate={handleStatsUpdate}
        onFinishSession={() => {
          setSession(null)
          setFocus('progress') // Fly to Right Wall to see updated XP
        }}
        onMood={setMood}
      />
    </div>
  ) : (
    <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3 text-black">
      <h2 className="font-display text-xl font-bold text-black">
        No active lesson yet
      </h2>
      <p className="text-sm text-slate-800 max-w-xs">
        Head to the center wall to type a question or snap a photo of your notebook.
      </p>
      <button
        type="button"
        onClick={() => setFocus('ask')}
        className="px-4 py-2 rounded-lg bg-black hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
      >
        Go to Center Wall (Ask)
      </button>
    </div>
  )

  // Right Wall: Progress, streak & quick navigation
  const progressWallContent = (
    <div className="h-full flex flex-col justify-between p-3 text-black space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Student Progress
        </p>
        <h2 className="font-display text-xl font-bold text-black mt-0.5">
          Hey {firstName}!
        </h2>
        <p className="text-xs text-slate-800">
          {profile.role === 'admin'
            ? 'Admin Test Mode'
            : `${profile.grade_level} • ${profile.syllabus}`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 text-center">
          <Flame className="w-5 h-5 text-amber-600 mx-auto mb-1" />
          <p className="font-display text-3xl font-bold text-black">{streak}</p>
          <p className="text-xs font-semibold text-black mt-0.5">Day Streak</p>
        </div>
        <div className="rounded-xl bg-indigo-50 border border-indigo-300 p-4 text-center">
          <Trophy className="w-5 h-5 text-indigo-700 mx-auto mb-1" />
          <p className="font-display text-3xl font-bold text-black">{xp}</p>
          <p className="text-xs font-semibold text-black mt-0.5">Total XP</p>
        </div>
      </div>

      <div className="rounded-xl bg-slate-100 border border-slate-300 p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            Current Topic
          </p>
          <p className="text-sm font-semibold text-black truncate">
            {topic ?? 'Ready for a new question'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFocus(topic ? 'lesson' : 'ask')}
          className="px-3 py-1.5 rounded-lg bg-black hover:bg-slate-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
        >
          {topic ? 'Resume' : 'Ask'}
        </button>
      </div>
    </div>
  )

  const backBar = (
    <div className="flex items-center justify-between">
      <button
        type="button"
        onClick={goRoom2d}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to the room
      </button>
      {view === 'lesson' && (
        <button
          type="button"
          onClick={() => {
            setSession(null)
            setView('ask')
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Ask a new question
        </button>
      )}
    </div>
  )

  return (
    <div
      className={`min-h-dvh ${
        dark ? 'room' : 'bg-slate-50'
      } ${hub3d ? 'flex flex-col h-dvh overflow-hidden' : dark ? 'pb-28' : 'pb-12'}`}
    >
      {/* Top bar */}
      <header
        className={`sticky top-0 z-20 backdrop-blur border-b ${
          dark
            ? 'bg-[#0a1b22]/80 border-white/10'
            : 'bg-white/90 border-slate-200'
        }`}
      >
        <div
          className={`${
            isDashboardMode ? 'max-w-4xl' : 'max-w-2xl'
          } mx-auto px-4 py-3 flex items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                dark ? 'bg-amber-400 text-slate-900' : 'bg-indigo-600 text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p
                className={`font-bold text-sm truncate ${
                  dark ? 'text-white' : 'text-slate-900'
                }`}
              >
                {profile.display_name}
              </p>
              <p
                className={`text-xs truncate ${
                  dark ? 'text-white/60' : 'text-slate-500'
                }`}
              >
                {profile.role === 'admin'
                  ? isDashboardMode
                    ? 'Monitor Dashboard'
                    : 'Admin Test Mode'
                  : `${profile.grade_level} • ${profile.syllabus}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {profile.role === 'admin' ? (
              <button
                type="button"
                onClick={toggleAdminView}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition cursor-pointer"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                {isDashboardMode ? 'Test Student View' : 'Back to Dashboard'}
              </button>
            ) : (
              <>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  {streak}d
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                  <Trophy className="w-3.5 h-3.5 text-indigo-600" />
                  {xp} XP
                </span>
              </>
            )}

            {dark && fx.supported && (
              <button
                type="button"
                onClick={fx.toggle}
                title={fx.pref ? 'Turn 3D off' : 'Turn 3D on'}
                aria-pressed={fx.pref}
                className={`p-2 rounded-lg transition cursor-pointer ${
                  fx.pref
                    ? 'text-amber-300 hover:bg-white/10'
                    : 'text-white/40 hover:text-white hover:bg-white/10'
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Switch user"
              className={`p-2 rounded-lg transition cursor-pointer ${
                dark
                  ? 'text-white/60 hover:text-white hover:bg-white/10'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {hub3d ? (
        /* 3D Study Room: all three walls host live interactive boards */
        <div className="relative flex-1 min-h-0">
          <RoomHub
            mood={mood}
            streak={streak}
            xp={xp}
            topic={topic}
            from={roomFrom}
            focus={focus}
            onBoard={handleBoard}
            onBack={handleBackToRoom}
            askContent={askWallContent}
            lessonContent={lessonWallContent}
            progressContent={progressWallContent}
          />

          {/* Keyboard / screen-reader shortcuts */}
          <div className="sr-only">
            <button type="button" onClick={() => handleBoard('ask')}>
              Focus center wall: Ask a question
            </button>
            <button type="button" onClick={() => handleBoard('lesson')}>
              Focus left wall: {topic ? `Lesson: ${topic}` : 'Lesson'}
            </button>
            <button type="button" onClick={() => handleBoard('progress')}>
              Focus right wall: Progress
            </button>
          </div>

          {roomFrom === 'entry' && (
            <div className="light-fade pointer-events-none absolute inset-0 z-20 bg-amber-100" />
          )}
        </div>
      ) : (
        <main
          className={`${
            isDashboardMode ? 'max-w-4xl' : 'max-w-2xl'
          } w-full mx-auto px-4 pt-5 space-y-5`}
        >
          {isDashboardMode ? (
            <AdminDashboard pin={pin} />
          ) : (
            <>
              {solveError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
                  {solveError}
                </div>
              )}

              {view === 'room' && (
                <RoomMenu
                  name={firstName}
                  streak={streak}
                  xp={xp}
                  topic={topic}
                  onAsk={() => setView('ask')}
                  onLesson={() => setView('lesson')}
                />
              )}

              {view === 'ask' && (
                <>
                  {backBar}
                  <QuestionInput pin={pin} solving={solving} onSolve={handleSolve} />
                </>
              )}

              {view === 'lesson' && session && (
                <>
                  {backBar}
                  <div className="space-y-4 text-black">
                    <TutorCard subject={activeSubject} session={session} />
                    <PracticeLoop
                      key={session.session_id}
                      pin={pin}
                      sessionId={session.session_id}
                      subject={activeSubject}
                      questions={session.practice_questions}
                      onStatsUpdate={handleStatsUpdate}
                      onFinishSession={() => {
                        setSession(null)
                        setRoomFrom('lesson')
                        setView('room')
                      }}
                      onMood={setMood}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </main>
      )}

      {showDock && <CoachDock mood={mood} />}
    </div>
  )
}