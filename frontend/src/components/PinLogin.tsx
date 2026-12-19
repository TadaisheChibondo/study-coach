import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Lock } from 'lucide-react'
import { LoginHero } from '../scene/Scene3D'
import type { LockKey, LockStatus } from '../scene/types'

interface PinLoginProps {
  enabled3d: boolean
  canToggle3d: boolean
  onToggle3d: () => void
  onLogin: (pin: string, onVerified: () => void) => Promise<void>
}

export function PinLogin({ enabled3d, canToggle3d, onToggle3d, onLogin }: PinLoginProps) {
  const [pin, setPin] = useState('')
  const [status, setStatus] = useState<LockStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const submit = useCallback(
    async (value: string) => {
      if (value.length < 4) {
        setError('Your PIN has at least 4 digits.')
        setStatus('error')
        return
      }
      setStatus('checking')
      setError(null)
      try {
        await onLogin(value, () => setStatus('open'))
        // success: App swaps screens after the door animation and this unmounts
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Wrong PIN. Try again.')
        setPin('')
        setStatus('error')
      }
    },
    [onLogin]
  )

  /** Every input path (lock keys, physical keyboard) goes through here. */
  const press = useCallback(
    (k: LockKey) => {
      if (status === 'checking' || status === 'open') return
      if (status === 'error') {
        setStatus('idle')
        setError(null)
      }
      if (k === 'back') setPin((p) => p.slice(0, -1))
      else if (k === 'enter') void submit(pin)
      else setPin((p) => (p.length < 8 ? p + k : p))
    },
    [status, pin, submit]
  )

  useEffect(() => {
    if (!enabled3d) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key as LockKey)
      else if (e.key === 'Backspace') press('back')
      else if (e.key === 'Enter') press('enter')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled3d, press])

  const open = status === 'open'

  /* ---------- 3D: the door ---------- */
  if (enabled3d) {
    const hint =
      status === 'error'
        ? error
        : status === 'checking'
          ? 'Checking…'
          : open
            ? 'Welcome in.'
            : 'Enter your PIN, then press the green check.'

    return (
      <div className="room relative h-dvh overflow-hidden">
        <LoginHero pinLength={pin.length} status={status} onKey={press} />

        <div className="pointer-events-none absolute inset-x-0 top-0 pt-5 text-center">
          <h1 className="font-display text-xl font-bold text-white">Study Coach</h1>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-4 pb-5 text-center space-y-2">
          <p
            aria-live="polite"
            className={`text-sm font-medium ${status === 'error' ? 'text-rose-200' : 'text-white/70'}`}
          >
            {hint}
          </p>
          {canToggle3d && (
            <button
              type="button"
              onClick={onToggle3d}
              className="pointer-events-auto text-xs text-white/40 hover:text-white/70 underline cursor-pointer"
            >
              Use simple login
            </button>
          )}
        </div>

        <p className="sr-only">
          Type your PIN with the keyboard and press Enter, or use the simple login.
        </p>

        {/* light floods in as the door opens, hiding the screen swap */}
        <div
          className={`pointer-events-none absolute inset-0 z-20 bg-amber-100 transition-opacity duration-700 delay-500 ${
            open ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    )
  }

  /* ---------- plain form: 3D off or unsupported ---------- */
  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!pin.trim() || status === 'checking') return
    await submit(pin.trim())
  }

  return (
    <div className="room min-h-dvh flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#0a1b22]/85 border border-white/10 p-6 shadow-2xl">
        <div className="text-center mb-5">
          <h1 className="font-display text-2xl font-bold text-white">Study Coach</h1>
          <p className="text-sm text-white/60 mt-1">Enter your PIN to start studying</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              autoFocus
              disabled={status === 'checking'}
              className="w-full pl-10 pr-4 py-3 text-center text-lg tracking-[0.4em] font-semibold text-white placeholder:text-white/30 placeholder:tracking-normal rounded-xl bg-white/5 border border-white/15 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-amber-400"
            />
          </div>

          {error && (
            <p className="text-sm text-rose-200 text-center bg-rose-500/15 border border-rose-400/30 rounded-lg py-2 px-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={status === 'checking' || pin.length < 4}
            className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-white/40 text-slate-900 font-semibold transition cursor-pointer disabled:cursor-not-allowed"
          >
            {status === 'checking' ? 'Checking PIN...' : 'Start studying'}
          </button>
        </form>

        {canToggle3d && (
          <button
            type="button"
            onClick={onToggle3d}
            className="mt-4 w-full text-xs text-white/40 hover:text-white/70 underline cursor-pointer"
          >
            Try the 3D door
          </button>
        )}
      </div>
    </div>
  )
}
