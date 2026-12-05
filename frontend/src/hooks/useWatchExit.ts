import { useCallback, useEffect } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'

/**
 * Exit handler for the full-screen Watch theater: back button and Esc go back
 * in history when there is somewhere to go back to, otherwise to the home feed.
 */
export function useWatchExit() {
  const navigate = useNavigate()
  const router = useRouter()

  const exit = useCallback(() => {
    if (window.history.length > 1) router.history.back()
    else void navigate({ to: '/' })
  }, [navigate, router])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') exit()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [exit])

  return exit
}
