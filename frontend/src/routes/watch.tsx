import { createFileRoute } from '@tanstack/react-router'
import AppShell from '../components/AppShell'
import WatchFeed from '../components/watch/WatchFeed'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { useWatchExit } from '../hooks/useWatchExit'

export const Route = createFileRoute('/watch')({
  component: WatchRoute,
})

/** Vertical shorts feed (FR-5.3) inside the app shell. */
export function WatchRoute() {
  useSessionGuard()
  const exit = useWatchExit()
  return (
    <AppShell>
      <WatchFeed onExit={exit} />
    </AppShell>
  )
}
