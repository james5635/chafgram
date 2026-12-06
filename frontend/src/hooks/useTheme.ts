import { useCallback, useEffect, useState } from 'react'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  isThemeChoice,
  readTheme,
  type ThemeChoice,
} from '../lib/theme'

function prefersDark(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-color-scheme: dark)').matches
}

/**
 * Reads, applies and persists the theme choice. Keeps tabs in sync through the
 * storage event and lets Auto follow system changes.
 */
export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>('auto')

  useEffect(() => {
    const initial = readTheme(window.localStorage)
    setChoice(initial)
    applyTheme(initial, prefersDark())

    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return
      const next = isThemeChoice(event.newValue) ? event.newValue : 'auto'
      setChoice(next)
      applyTheme(next, prefersDark())
    }
    window.addEventListener('storage', onStorage)

    const media = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null
    const onSystem = () => {
      if (readTheme(window.localStorage) === 'auto' && media) applyTheme('auto', media.matches)
    }
    media?.addEventListener('change', onSystem)

    return () => {
      window.removeEventListener('storage', onStorage)
      media?.removeEventListener('change', onSystem)
    }
  }, [])

  const select = useCallback((next: ThemeChoice) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, next)
    setChoice(next)
    applyTheme(next, prefersDark())
  }, [])

  return { choice, select }
}
