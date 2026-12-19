import { useState, type FormEvent } from 'react'
import { BookOpen, Lock } from 'lucide-react'

interface PinLoginProps {
  onLogin: (pin: string) => Promise<void>
}

export function PinLogin({ onLogin }: PinLoginProps) {
  const [pin, setPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!pin.trim()) return
    setLoading(true)
    setError(null)
    try {
      await onLogin(pin.trim())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid PIN')
      setPin('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-indigo-50 to-slate-100">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mb-3 shadow-sm">
            <BookOpen className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Study Coach</h1>
          <p className="text-sm text-slate-500 mt-1">
            Enter your 4-digit PIN to start studying
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter PIN"
              autoFocus
              className="w-full pl-10 pr-4 py-3 text-center text-lg tracking-[0.4em] font-semibold rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          {error && (
            <p className="text-sm text-rose-600 text-center bg-rose-50 border border-rose-200 rounded-lg py-2 px-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || pin.length < 4}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold transition cursor-pointer disabled:cursor-not-allowed"
          >
            {loading ? 'Checking PIN...' : 'Start Studying'}
          </button>
        </form>
      </div>
    </div>
  )
}