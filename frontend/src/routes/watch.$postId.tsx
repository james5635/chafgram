import { createFileRoute, useParams } from '@tanstack/react-router'
import AppShell from '../components/AppShell'
import WatchFeed from '../components/watch/WatchFeed'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { useWatchExit } from '../hooks/useWatchExit'

export const Route = createFileRoute('/watch/$postId')({
  component: WatchPostRoute,
})

/**
 * Deep link into the Watch feed: opens the feed scrolled to this video,
 * fetching more pages until the post is found (FR-5.3).
 */
export function WatchPostRoute() {
  useSessionGuard()
  const { postId } = useParams({ from: '/watch/$postId' })
  const exit = useWatchExit()
  return (
    <AppShell>
      <WatchFeed initialPostId={postId} onExit={exit} />
    </AppShell>
  )
}
