import { useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Loader2,
  XCircle,
} from 'lucide-react'
import { checkPracticeAnswer } from '../api'
import type { CheckResponse, PracticeQuestion } from '../types'
import { MathText } from './MathText'
import type { Mood } from '../scene/mood'

interface PracticeLoopProps {
  pin: string
  sessionId: string
  subject: string
  questions: PracticeQuestion[]
  onStatsUpdate: (totalXp: number, currentStreak: number) => void
  onFinishSession: () => void
  onMood?: (mood: Mood, resetMs?: number) => void
}

export function PracticeLoop({
  pin,
  sessionId,
  subject,
  questions,
  onStatsUpdate,
  onFinishSession,
  onMood,
}: PracticeLoopProps) {
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [attemptNumber, setAttemptNumber] = useState(1)
  const [hintsRevealed, setHintsRevealed] = useState(0)
  const [checking, setChecking] = useState(false)
  const [result, setResult] = useState<CheckResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sessionXp, setSessionXp] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [completed, setCompleted] = useState(false)

  if (questions.length === 0) {
    return (
      <div className="paper p-5 text-center space-y-3">
        <p className="text-sm text-slate-600">
          No practice questions were generated for this topic.
        </p>
        <button
          type="button"
          onClick={onFinishSession}
          className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold cursor-pointer"
        >
          Ask Another Question
        </button>
      </div>
    )
  }

  if (completed) {
    return (
      <div className="paper p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          <Award className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Practice Complete!
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            You got <span className="font-semibold">{correctCount}</span> out of{' '}
            <span className="font-semibold">{questions.length}</span> right and
            earned{' '}
            <span className="font-semibold text-emerald-700">
              +{sessionXp} XP
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={onFinishSession}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition cursor-pointer"
        >
          Study Another Question
        </button>
      </div>
    )
  }

  const currentQ = questions[index]
  const canAdvance = Boolean(result?.is_correct || result?.needs_human_help)

  async function handleCheck(e: FormEvent) {
    e.preventDefault()
    if (!answer.trim() || checking || canAdvance) return

    setChecking(true)
    setError(null)
    onMood?.('thinking')
    try {
      const res = await checkPracticeAnswer(pin, {
        session_id: sessionId,
        subject,
        question_text: currentQ.question_text,
        expected_answer: currentQ.expected_answer,
        student_answer: answer.trim(),
        attempt_number: attemptNumber,
        hints_used: hintsRevealed,
      })

      setResult(res)
      onStatsUpdate(res.total_xp, res.current_streak)
      onMood?.(res.is_correct ? 'happy' : 'oops', 2500)

      if (res.is_correct) {
        setSessionXp((prev) => prev + res.xp_awarded)
        setCorrectCount((prev) => prev + 1)
      } else {
        setAttemptNumber((prev) => prev + 1)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check answer')
      onMood?.('idle')
    } finally {
      setChecking(false)
    }
  }

  function handleNext() {
    if (index + 1 >= questions.length) {
      onMood?.('happy', 3500)
      setCompleted(true)
      return
    }
    setIndex((prev) => prev + 1)
    setAnswer('')
    setAttemptNumber(1)
    setHintsRevealed(0)
    setResult(null)
    setError(null)
  }

  return (
    <div className="paper p-5 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Your Turn — Practice {index + 1} of {questions.length}
        </span>
        <div className="flex gap-1.5">
          {questions.map((_, i) => (
            <span
              key={i}
              className={`h-2 w-7 rounded-full ${
                i < index
                  ? 'bg-emerald-500'
                  : i === index
                    ? 'bg-indigo-600'
                    : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Question text & optional LaTeX */}
      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
        <MathText content={currentQ.question_text} />
        {currentQ.question_latex && (
          <div className="pt-1 text-center">
            <MathText content={`$$${currentQ.question_latex}$$`} />
          </div>
        )}
      </div>

      {/* Progressive hints */}
      {hintsRevealed > 0 && (
        <div className="space-y-2">
          {currentQ.hints.slice(0, hintsRevealed).map((hint, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900"
            >
              <Lightbulb className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
              <div>
                <span className="font-semibold">Hint {i + 1}: </span>
                <MathText content={hint} className="inline space-y-0" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Answer form */}
      <form onSubmit={handleCheck} className="space-y-3">
        <input
          type="text"
          value={answer}
          disabled={canAdvance || checking}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder={
            subject === 'Mathematics'
              ? 'Type your final answer (e.g., 4 or x = 4 or 2, 3)'
              : 'Type your answer in your own words...'
          }
          className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          {hintsRevealed < currentQ.hints.length && !canAdvance ? (
            <button
              type="button"
              onClick={() => setHintsRevealed((prev) => prev + 1)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-900 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" />
              Need a hint? ({currentQ.hints.length - hintsRevealed} left, -5 XP)
            </button>
          ) : (
            <span className="text-xs text-slate-400">
              Attempt {Math.min(attemptNumber, 3)} of 3
            </span>
          )}

          {!canAdvance && (
            <button
              type="submit"
              disabled={checking || !answer.trim()}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {checking ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Checking...
                </>
              ) : (
                'Check Answer'
              )}
            </button>
          )}
        </div>
      </form>

      {error && (
        <p className="text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
          {error}
        </p>
      )}

      {/* Feedback Banner */}
      {result && (
        <div
          className={`rounded-xl p-4 border space-y-2 ${
            result.is_correct
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : result.needs_human_help
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {result.is_correct ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            ) : result.needs_human_help ? (
              <HelpCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}

            <div className="text-sm space-y-1">
              <p className="font-semibold">
                {result.is_correct
                  ? `Correct! +${result.xp_awarded} XP`
                  : result.needs_human_help
                    ? 'Flagged for Tadaishe to help you'
                    : 'Not quite yet — try again'}
              </p>
              <p>{result.feedback}</p>
              {result.needs_human_help && (
                <p className="text-xs pt-1">
                  Reference answer:{' '}
                  <span className="font-mono font-semibold">
                    {currentQ.expected_answer}
                  </span>
                </p>
              )}
              <p className="text-[11px] opacity-70">
                Checked by {result.checked_by === 'sympy' ? 'Python SymPy' : 'AI Tutor'}
              </p>
            </div>
          </div>

          {canAdvance && (
            <button
              type="button"
              onClick={handleNext}
              className="mt-2 w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              {index + 1 >= questions.length
                ? 'Finish Practice'
                : 'Next Practice Question'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}