import { useCallback, useState } from 'react'

const KEY = 'study_coach_3d'

let cached: boolean | null = null

/** WebGL available, not a very weak device, user hasn't asked for reduced motion. Computed once. */
function deviceSupports3D(): boolean {
  if (cached !== null) return cached
  try {
    const nav = navigator as Navigator & { deviceMemory?: number }
    const weak = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 1
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    cached = Boolean(gl) && !weak && !reduced
  } catch {
    cached = false
  }
  return cached
}

export function useFx() {
  const [pref, setPref] = useState<boolean>(() => {
    try {
      return localStorage.getItem(KEY) !== 'off'
    } catch {
      return true
    }
  })

  const toggle = useCallback(() => {
    const next = !pref
    setPref(next)
    try {
      localStorage.setItem(KEY, next ? 'on' : 'off')
    } catch {
      /* private mode: preference just won't persist */
    }
  }, [pref])

  const supported = deviceSupports3D()
  return { enabled: pref && supported, supported, pref, toggle }
}
