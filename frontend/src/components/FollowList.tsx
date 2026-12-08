import { useQuery } from '@apollo/client/react'
import { Link, useParams } from '@tanstack/react-router'
import AppShell from './AppShell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import FollowButton from './FollowButton'
import {
  FollowersDocument,
  FollowingDocument,
  MeDocument,
} from '@/generated/graphql'
import type { FollowersQuery, FollowingQuery } from '@/generated/graphql'
import { useI18n } from '../i18n'

interface FollowListProps {
  kind: 'followers' | 'following'
}

/** Shared member list for the followers/following routes. */
export default function FollowList({ kind }: FollowListProps) {
  const { t } = useI18n()
  // These routes are intentionally un-nested from /profile/$username, so read
  // params from whichever route is active rather than requiring that match.
  const params = useParams({ strict: false })
  const { data: meData, loading: meLoading, error: meError } = useQuery(MeDocument, {
    skip: params.username !== 'me',
  })
  const username = params.username === 'me' ? meData?.me?.username : params.username

  const query = kind === 'followers' ? FollowersDocument : FollowingDocument
  const { data, loading: listLoading, error: listError } = useQuery(query, {
    variables: { username: username ?? '', first: 50 },
    skip: !username,
  })
  const pending = (params.username === 'me' && meLoading) || (!!username && listLoading)
  const failed = Boolean(meError || listError || (!pending && params.username === 'me' && !username))
  const members = kind === 'followers'
    ? (data as FollowersQuery | undefined)?.followers ?? []
    : (data as FollowingQuery | undefined)?.following ?? []

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8">
        <h1 className="m-0 mb-6 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl">
          {t(kind === 'followers' ? 'follow.followers' : 'follow.following')}
        </h1>

        {failed && (
          <p role="alert" className="m-0 text-sm text-[var(--sea-ink-soft)]">
            {kind === 'followers'
              ? t('follow.followersError')
              : t('follow.followingError')}
          </p>
        )}

        {pending && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
            {[0, 1, 2, 3].map((n) => (
              <Skeleton key={n} className="island-shell h-44 rounded-xl" />
            ))}
          </div>
        )}

        {!pending && !failed && members.length === 0 && (
          <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
            {kind === 'followers' ? t('follow.noFollowers') : t('follow.noFollowing')}
          </p>
        )}

        {!pending && !failed && members.length > 0 && (
          <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {members.map((member) => (
              <li key={member.id}>
                <Card className="flex h-full flex-col items-center gap-3 rounded-xl p-4 text-center">
                  <Link
                    to="/profile/$username"
                    params={{ username: member.username }}
                    className="flex min-w-0 flex-col items-center gap-2 no-underline"
                  >
                    <Avatar className="size-16" aria-label={member.displayName}>
                      {member.avatarUrl && <AvatarImage src={member.avatarUrl} alt={member.displayName} />}
                      <AvatarFallback name={member.displayName} seed={member.username} />
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-[var(--sea-ink)]">{member.displayName}</span>
                      <span className="block truncate text-[0.75rem] text-[var(--sea-ink-soft)]">@{member.username}</span>
                    </span>
                  </Link>
                  <FollowButton
                    userId={member.id}
                    name={member.displayName}
                    isFollowing={member.isFollowing}
                    size="sm"
                  />
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  )
}
