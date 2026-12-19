import { useEffect, useState } from 'react'
import {
  BookOpen,
  Flame,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Trophy,
} from 'lucide-react'
import { fetchMe, solveQuestion } from './api'
import { AdminDashboard } from './components/AdminDashboard'
import { PinLogin } from './components/PinLogin'
import { PracticeLoop } from './components/PracticeLoop'
import { QuestionInput } from './components/QuestionInput'
import { TutorCard } from './components/TutorCard'
import type { SolveResponse, UserProfile } from './types'

const STORAGE_KEY = 'study_coach_pin'

export default function App() {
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

  async function handleLogin(enteredPin: string) {
    const me = await fetchMe(enteredPin)
    sessionStorage.setItem(STORAGE_KEY, enteredPin)
    setPin(enteredPin)
    setProfile(me)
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
    window.history.replaceState({}, '', '/')
  }

  function toggleAdminView() {
    const next = adminView === 'dashboard' ? 'study' : 'dashboard'
    setAdminView(next)
    window.history.replaceState({}, '', next === 'dashboard' ? '/dashboard' : '/')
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
    try {
      const res = await solveQuestion(pin, payload)
      setSession(res)
    } catch (err) {
      setSolveError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while solving. Please try again.'
      )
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
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Loading your study space...
      </div>
    )
  }

  if (!pin || !profile) {
    return <PinLogin onLogin={handleLogin} />
  }

  const isDashboardMode = profile.role === 'admin' && adminView === 'dashboard'

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      {/* Top bar */}
      <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-slate-200">
        <div
          className={`${
            isDashboardMode ? 'max-w-4xl' : 'max-w-2xl'
          } mx-auto px-4 py-3 flex items-center justify-between gap-3`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 text-sm truncate">
                {profile.display_name}
              </p>
              <p className="text-xs text-slate-500 truncate">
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
                  {profile.current_streak ?? 0}d
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                  <Trophy className="w-3.5 h-3.5 text-indigo-600" />
                  {profile.total_xp ?? 0} XP
                </span>
              </>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Switch user"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main workspace */}
      <main
        className={`${
          isDashboardMode ? 'max-w-4xl' : 'max-w-2xl'
        } mx-auto px-4 pt-5 space-y-5`}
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

            {!session ? (
              <QuestionInput
                pin={pin}
                solving={solving}
                onSolve={handleSolve}
              />
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Active Lesson
                  </span>
                  <button
                    type="button"
                    onClick={() => setSession(null)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Ask a new question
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
                  onFinishSession={() => setSession(null)}
                />
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}