import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Target,
  Trophy,
} from 'lucide-react'
import { fetchDashboard } from '../api'
import type { DashboardStudent } from '../types'

interface AdminDashboardProps {
  pin: string
}

function formatShortDate(iso: string): string {
  const dt = new Date(iso)
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function AdminDashboard({ pin }: AdminDashboardProps) {
  const [students, setStudents] = useState<DashboardStudent[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date())

  async function loadData(isManualRefresh = false) {
    if (isManualRefresh) setRefreshing(true)
    else setLoading(true)
    setError(null)

    try {
      const data = await fetchDashboard(pin)
      setStudents(data.students)
      setLastUpdated(new Date())
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load dashboard data.'
      )
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadData(false)
  }, [pin])

  async function handleCopySummary() {
    const dateStamp = lastUpdated.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
    const lines = [`Study Coach Report (${dateStamp})`, '']
    for (const st of students) {
      lines.push(
        `*${st.name}* (${st.grade_level} ${st.syllabus})`,
        `• XP: ${st.total_xp} | Streak: ${st.streak}d | 1st-Try Accuracy: ${st.first_try_accuracy}%`,
        `• Sessions logged: ${st.sessions_logged}`
      )
      if (st.stuck_topics.length > 0) {
        const uniqueStuck = Array.from(new Set(st.stuck_topics))
        lines.push(`• Needs help with: ${uniqueStuck.join(', ')}`)
      }
      if (st.recent_topics.length > 0) {
        const recent = st.recent_topics
          .slice(0, 3)
          .map((t) => `${t.subject}: ${t.topic}`)
          .join('; ')
        lines.push(`• Recent: ${recent}`)
      }
      lines.push('')
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n').trim())
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setError('Clipboard access blocked by browser.')
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading study logs...
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 space-y-3">
        <p className="text-sm text-rose-700 font-medium">{error}</p>
        <button
          type="button"
          onClick={() => loadData(true)}
          className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
        >
          Retry
        </button>
      </div>
    )
  }

  const maxXp = Math.max(100, ...students.map((s) => s.total_xp))
  const totalSessions = students.reduce((sum, s) => sum + s.sessions_logged, 0)

  return (
    <div className="space-y-4">
      {/* Action bar (stays cleanly above the screenshot card) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-slate-500">
          <Clock className="w-3.5 h-3.5" />
          <span>
            Updated{' '}
            {lastUpdated.toLocaleTimeString(undefined, {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Text Summary
              </>
            )}
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => loadData(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
        </div>
      </div>

      {/* Screenshot-friendly Report Frame */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-5">
        {/* Snapshot Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Study Progress Snapshot
            </p>
            <h1 className="text-xl font-bold text-slate-900">
              {lastUpdated.toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </h1>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
            {totalSessions} Total Sessions Logged
          </div>
        </div>

        {/* Head-to-Head Scoreboard */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Mastery XP Comparison
          </p>
          <div className="space-y-3">
            {students.map((st, idx) => {
              const pct = Math.min(100, Math.round((st.total_xp / maxXp) * 100))
              const barColor = idx === 0 ? 'bg-indigo-600' : 'bg-emerald-600'
              return (
                <div key={st.id} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-800">
                      {st.name}
                    </span>
                    <span className="font-bold text-slate-900">
                      {st.total_xp} XP
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.max(pct, st.total_xp > 0 ? 6 : 0)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Side-by-Side Student Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {students.map((st) => {
            const uniqueStuck = Array.from(new Set(st.stuck_topics))
            return (
              <div
                key={st.id}
                className="rounded-2xl border border-slate-200 p-4 space-y-4 bg-white"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {st.name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {st.grade_level} • {st.syllabus}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                    <Flame className="w-3.5 h-3.5 text-amber-500" />
                    {st.streak}d streak
                  </span>
                </div>

                {/* Key Metrics */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-indigo-50/70 p-2.5">
                    <Trophy className="w-4 h-4 text-indigo-600 mx-auto mb-1" />
                    <p className="text-base font-bold text-slate-900">
                      {st.total_xp}
                    </p>
                    <p className="text-[11px] text-slate-500">XP</p>
                  </div>

                  <div className="rounded-xl bg-emerald-50/70 p-2.5">
                    <Target className="w-4 h-4 text-emerald-600 mx-auto mb-1" />
                    <p className="text-base font-bold text-slate-900">
                      {st.first_try_accuracy}%
                    </p>
                    <p className="text-[11px] text-slate-500">1st Try</p>
                  </div>

                  <div className="rounded-xl bg-slate-100 p-2.5">
                    <CheckCircle2 className="w-4 h-4 text-slate-600 mx-auto mb-1" />
                    <p className="text-base font-bold text-slate-900">
                      {st.sessions_logged}
                    </p>
                    <p className="text-[11px] text-slate-500">Topics</p>
                  </div>
                </div>

                {/* Needs Human Help Alert */}
                {uniqueStuck.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>Needs Help With:</span>
                    </div>
                    <p className="text-xs text-amber-800">
                      {uniqueStuck.join(' • ')}
                    </p>
                  </div>
                )}

                {/* Recent Activity Log */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recent Activity
                  </p>
                  {st.recent_topics.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">
                      No study sessions logged yet.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {st.recent_topics.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-800 truncate">
                              {item.topic}
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              {formatShortDate(item.created_at)}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-medium">
                              {item.subject}
                            </span>
                            {item.sympy_verified === true && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700 font-medium">
                                <ShieldCheck className="w-3 h-3" />
                                Verified
                              </span>
                            )}
                            {item.needs_human_help && (
                              <span className="text-amber-700 font-semibold">
                                • Stuck
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}