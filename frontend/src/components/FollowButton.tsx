import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { FollowDocument, UnfollowDocument } from '../generated/graphql'
import { useI18n } from '../i18n'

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
      <button
        type="button"
        aria-label={`${following ? t('follow.unfollow') : t('follow.follow')} ${name}`}
        onClick={() => void toggle()}
        disabled={disabled}
        className={`rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${
          size === 'sm' ? 'min-h-11 px-3 py-1 text-xs' : 'min-h-11 px-4 py-2 text-sm'
        } ${
          following
            ? 'border-[var(--line)] bg-transparent font-semibold text-[var(--sea-ink)] hover:bg-[var(--brand-light)]'
            : 'border-[var(--brand)] bg-[var(--brand)] font-semibold text-white hover:bg-[var(--brand-dark)]'
        }`}
      >
        {following ? t('follow.following') : t('follow.follow')}
      </button>
      {error && (
        <span role="alert" className="text-[0.75rem] text-[var(--sea-ink-soft)]">
          {error}
        </span>
      )}
    </span>
  )
}
