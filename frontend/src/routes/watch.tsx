import { createFileRoute } from '@tanstack/react-router'
import WatchFeed from '../components/watch/WatchFeed'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { useWatchExit } from '../hooks/useWatchExit'

export const Route = createFileRoute('/watch')({
  component: WatchRoute,
})

/**
 * Full-screen vertical shorts feed (FR-5.3). Renders without the app shell —
 * the theater covers the rail, like the public marketing/auth pages.
 */
export function WatchRoute() {
  useSessionGuard()
  const exit = useWatchExit()
  return <WatchFeed onExit={exit} />
}
