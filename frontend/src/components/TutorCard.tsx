import {
  AlertTriangle,
  CheckCircle2,
  CirclePlay,
  ExternalLink,
} from 'lucide-react'
import type { SolveResponse } from '../types'
import { MathText } from './MathText'

interface TutorCardProps {
  subject: string
  session: SolveResponse
}

export function TutorCard({ subject, session }: TutorCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {subject}
          </span>
          <h2 className="text-lg font-bold text-slate-900">{session.topic}</h2>
        </div>

        {session.sympy_verified === true && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Math Verified by Python
          </span>
        )}

        {session.sympy_verified === false && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            Unverified — double-check with Tadaishe
          </span>
        )}
      </div>

      {/* Step-by-step explanation */}
      <MathText content={session.step_by_step_markdown} />

      {/* Final answer callout */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Final Answer
        </span>
        <div className="mt-1 font-semibold text-slate-900">
          <MathText content={session.ai_final_answer} />
        </div>
      </div>

      {/* Optional YouTube link */}
      <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl bg-rose-50/70 border border-rose-100 p-3">
        <div className="flex items-center gap-2 text-sm text-slate-700">
          <CirclePlay className="w-5 h-5 text-rose-600 shrink-0" />
          <span>Still tricky? Watch a quick video on this topic.</span>
        </div>
        <a
          href={session.youtube_search_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition shrink-0"
        >
          Search YouTube
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  )
}