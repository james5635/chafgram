import { createFileRoute, redirect } from '@tanstack/react-router'

/**
 * Legacy standalone thread URL. The thread lives inside the two-pane
 * `/messages` screen now — this route only redirects there instead of
 * rendering a stale demo thread.
 */
export const Route = createFileRoute('/messages/$conversationId')({
  beforeLoad: () => {
    throw redirect({ to: '/messages', replace: true })
  },
})
