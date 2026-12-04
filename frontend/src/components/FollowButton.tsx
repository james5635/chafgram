import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { FollowDocument, UnfollowDocument } from '../generated/graphql'
import { useI18n } from '../i18n'
import { Button } from './ui/button'

interface FollowButtonProps {
  userId: string
  name: string
  isFollowing: boolean
  size?: 'sm' | 'md'
  disabled?: boolean
  onOptimisticChange?: (following: boolean) => void
}

/** Optimistic Follow / Unfollow control for a real member id. */
export default function FollowButton({
  userId,
  name,
  isFollowing,
  size = 'md',
  disabled = false,
  onOptimisticChange,
}: FollowButtonProps) {
  const { t } = useI18n()
  const [following, setFollowing] = useState(isFollowing)
  const [error, setError] = useState<string | null>(null)
  const pending = useRef(false)
  const [follow] = useMutation(FollowDocument)
  const [unfollow] = useMutation(UnfollowDocument)

  useEffect(() => setFollowing(isFollowing), [isFollowing])

  async function toggle() {
    if (pending.current || disabled) return
    pending.current = true
    setError(null)

    const next = !following
    setFollowing(next)
    onOptimisticChange?.(next)

    try {
      if (next) {
        await follow({ variables: { id: userId } })
      } else {
        await unfollow({ variables: { id: userId } })
      }
    } catch {
      setFollowing(!next)
      onOptimisticChange?.(!next)
      setError(t('follow.error'))
    } finally {
      pending.current = false
    }
  }

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button
        type="button"
        variant={following ? 'outline' : 'default'}
        size={size === 'sm' ? 'sm' : 'default'}
        className="font-bold"
        aria-label={`${following ? t('follow.unfollow') : t('follow.follow')} ${name}`}
        onClick={() => void toggle()}
        disabled={disabled}
      >
        {following ? t('follow.following') : t('follow.follow')}
      </Button>
      {error && (
        <span role="alert" className="text-[0.75rem] text-[var(--sea-ink-soft)]">
          {error}
        </span>
      )}
    </span>
  )
}
