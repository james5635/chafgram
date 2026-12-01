import { createFileRoute } from '@tanstack/react-router'
import FollowList from '@/components/FollowList'

export const Route = createFileRoute('/profile/$username/followers')({
  component: Followers,
})

export function Followers() {
  return <FollowList kind="followers" />
}
