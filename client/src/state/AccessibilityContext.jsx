import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

/**
 * Accessibility + display preferences.
 * Saved in localStorage so they survive page changes and refreshes.
 * index.html applies the same saved values before the first paint (no flash).
 */
const KEY = 'forma:a11y:v1'

const osPrefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const defaults = () => ({
  theme: 'system', // 'light' | 'dark' | 'system'
  largeText: false,
  highContrast: false,
  reducedMotion: osPrefersReducedMotion(),
  colorBlind: false,
})

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...defaults(), ...JSON.parse(raw) }
  } catch {
    /* ignore: use defaults */
  }
  return defaults()
}

const AccessibilityContext = createContext(null)

export function AccessibilityProvider({ children }) {
  const [prefs, setPrefs] = useState(load)
  const [systemDark, setSystemDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
  )

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return undefined
    const onChange = (e) => setSystemDark(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolvedTheme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolvedTheme
    root.style.setProperty('--font-scale', prefs.largeText ? '1.15' : '1')
    prefs.highContrast ? (root.dataset.contrast = 'high') : delete root.dataset.contrast
    prefs.reducedMotion ? (root.dataset.motion = 'reduce') : delete root.dataset.motion
    prefs.colorBlind ? (root.dataset.cb = 'on') : delete root.dataset.cb
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs))
    } catch {
      /* storage blocked: preferences still apply for this visit */
    }
  }, [prefs, resolvedTheme])

  const setPref = useCallback((name, value) => setPrefs((p) => ({ ...p, [name]: value })), [])
  const reset = useCallback(() => setPrefs({ ...defaults(), reducedMotion: osPrefersReducedMotion() }), [])

  const value = useMemo(() => ({ ...prefs, resolvedTheme, setPref, reset }), [prefs, resolvedTheme, setPref, reset])
  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>
}

export function useAccessibility() {
  const context = useContext(AccessibilityContext)
  if (!context) throw new Error('useAccessibility must be used within AccessibilityProvider')
  return context
}
