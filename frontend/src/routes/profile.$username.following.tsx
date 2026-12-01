import { createFileRoute } from '@tanstack/react-router'
import FollowList from '@/components/FollowList'

export const Route = createFileRoute('/profile/$username/following')({
  component: Following,
})

export function Following() {
  return <FollowList kind="following" />
}
