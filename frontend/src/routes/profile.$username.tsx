import { useEffect, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useQuery } from '@apollo/client/react'
import { createFileRoute, Link, useParams } from '@tanstack/react-router'
import { MapPin, Calendar, Settings, Link as LinkIcon, Code2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import AppShell from '@/components/AppShell'
import PostCard from '@/components/PostCard'
import FollowButton from '@/components/FollowButton'
import { profileCoverPlaceholder } from '@/lib/placeholders'
import { toPostCardData } from '@/lib/post-mappers'
import { MemberDocument, MeDocument, MemberPostsDocument } from '@/generated/graphql'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/profile/$username')({
  component: Profile,
})

const COVER = profileCoverPlaceholder()

function ProfilePanels() {
  const { t } = useI18n()
  return (
    <aside className="hidden w-72 flex-shrink-0 space-y-4 py-6 pr-4 xl:block" aria-label={t('profile.details')}>
      <Card className="rounded-xl p-5">
        <h3 className="m-0 mb-4 text-base font-bold text-[var(--sea-ink)]">{t('profile.about')}</h3>
        <ul className="m-0 space-y-3 p-0 list-none">
          <li className="flex items-center gap-2.5 text-sm text-[var(--sea-ink-soft)]">
            <MapPin className="h-4 w-4" aria-hidden="true" /> {t('profile.location')}
          </li>
          <li className="flex items-center gap-2.5 text-sm text-[var(--sea-ink-soft)]">
            <LinkIcon className="h-4 w-4" aria-hidden="true" /> <span className="text-[var(--brand-dark)]">github.com/james5635</span>
          </li>
          <li className="flex items-center gap-2.5 text-sm text-[var(--sea-ink-soft)]">
            <Calendar className="h-4 w-4" aria-hidden="true" /> {t('profile.joined')}
          </li>
        </ul>
      </Card>
      <Card className="rounded-xl p-5">
        <h3 className="m-0 mb-4 flex items-center gap-2 text-base font-bold text-[var(--sea-ink)]">
          <Code2 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" /> {t('profile.skills')}
        </h3>
        <div className="flex flex-wrap gap-2">
          {['Python', 'TypeScript', 'Java', 'React'].map((skill) => (
            <Badge key={skill} variant="secondary">{skill}</Badge>
          ))}
        </div>
      </Card>
    </aside>
  )
}

export function Profile() {
  const { t, te, language } = useI18n()
  const params = useParams({ from: '/profile/$username' })
  const username = params.username
  const { data, loading, error } = useQuery(MemberDocument, {
    variables: { username },
    skip: !username || username === 'me',
  })
  const { data: meData } = useQuery(MeDocument, { skip: username !== 'me' })
  const member = data?.member ?? meData?.me
  const isSelf = username === 'me' || (!!member && member.username === meData?.me?.username)
  const [followerCount, setFollowerCount] = useState(member?.followerCount ?? 0)

  useEffect(() => {
    if (member?.followerCount !== undefined) setFollowerCount(member.followerCount)
  }, [member?.followerCount])

  // The route param can be the literal "me"; the backend needs the real username.
  const { data: postsData, loading: postsLoading, error: postsError } = useQuery(MemberPostsDocument, {
    variables: { username: member?.username ?? '', first: 20 },
    skip: !member?.username,
  })
  const posts = (postsData?.memberPosts ?? []).map((post) => toPostCardData(post, language))
  // The posts query is skipped until the member resolves; that pending window
  // is not an empty result.
  const postsPending = !member?.username || postsLoading

  return (
    <AppShell rightRail={<ProfilePanels />}>
      <div className="page-wrap px-4 pb-8 pt-6">
        <Card className="rise-in overflow-hidden rounded-xl">
          <div className="relative h-28 sm:h-32">
            <img src={COVER} alt={t('profile.cover')} className="h-full w-full object-cover" />
          </div>

          <div className="px-6 pb-4 sm:px-8">
            <div className="-mt-8 mb-1 inline-block rounded-full border-4 border-white bg-white shadow-md">
              <Avatar
                className="h-14 w-14"
                aria-label={member?.displayName ?? username ?? t('profile.member')}
              >
                <AvatarFallback name={member?.displayName ?? username ?? t('profile.member')} />
              </Avatar>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h1 className="m-0 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl">
                  {member?.displayName ?? (username === 'me' ? t('profile.yourProfile') : username)}
                </h1>
                <span className="text-sm font-medium text-[var(--sea-ink-soft)]">@{member?.username ?? username}</span>
                <p className="m-0 mt-2 max-w-md text-sm leading-6 text-[var(--sea-ink-soft)]">
                  {member?.bio ?? t('profile.noBio')}
                </p>
                <div className="mt-4 flex items-center gap-5 text-sm">
                  <Link
                    to="/profile/$username/followers"
                    params={{ username: member?.username ?? username }}
                    className="no-underline transition hover:opacity-80"
                  >
                    <span className="font-semibold text-[var(--sea-ink)]">{followerCount}</span>{' '}
                    <span className="text-[var(--sea-ink-soft)]">{t('follow.followers')}</span>
                  </Link>
                  <Link
                    to="/profile/$username/following"
                    params={{ username: member?.username ?? username }}
                    className="no-underline transition hover:opacity-80"
                  >
                    <span className="font-semibold text-[var(--sea-ink)]">{member?.followingCount ?? 0}</span>{' '}
                    <span className="text-[var(--sea-ink-soft)]">{t('follow.following')}</span>
                  </Link>
                </div>
              </div>
              <div className="flex flex-shrink-0 items-start gap-2">
                {isSelf ? (
                  <Button className="rounded-full bg-[var(--brand)] border border-[var(--brand)] px-4 py-2 text-sm font-semibold !text-white shadow-lg shadow-[var(--brand)]/30 transition hover:bg-[var(--brand-dark)]" asChild>
                    <span>{t('profile.editProfile')}</span>
                  </Button>
                ) : member ? (
                  <FollowButton
                    userId={member.id}
                    name={member.displayName}
                    isFollowing={member.isFollowing}
                    onOptimisticChange={(following) =>
                      setFollowerCount((count) => Math.max(0, count + (following ? 1 : -1)))
                    }
                  />
                ) : null}
                <Button variant="ghost" size="icon" aria-label={t('profile.settings')}>
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            {error && <p className="mt-4 text-sm text-[#9f3030]">{t('profile.couldNotLoad')} {te(error)}</p>}
            {loading && <Skeleton className="mt-4 h-16 rounded-xl" />}
            {!loading && !error && username !== 'me' && !member && (
              <p className="mt-4 text-sm text-[var(--sea-ink-soft)]">{t('profile.memberNotFound')}</p>
            )}

            <div className="mt-5 flex gap-6 border-t border-[var(--line)] pt-3">
              {([t('profile.tabs.posts'), t('profile.tabs.replies'), t('profile.tabs.media'), t('profile.tabs.likes')]).map((tab, i) => (
                <Button
                  key={tab}
                  type="button"
                  variant="ghost"
                  className={`border-b-2 pb-2 text-sm font-semibold transition ${
                    i === 0
                      ? 'border-[var(--brand)] text-[var(--brand-dark)]'
                      : 'border-transparent text-[var(--sea-ink-soft)] hover:text-[var(--sea-ink)]'
                  }`}
                >
                  {tab}
                </Button>
              ))}
            </div>

          </div>
        </Card>

        <section className="mt-8 space-y-6">
          <div aria-busy={postsPending}>
            {postsError && (
              <Alert variant="destructive"><AlertDescription>
                {t('profile.postsError')}
              </AlertDescription></Alert>
            )}

            {postsPending && (
              <div className="space-y-6">
                {[0, 1, 2].map((n) => (
                  <Skeleton key={n} className="island-shell h-48 rounded-xl" />
                ))}
              </div>
            )}

            {!postsPending && !postsError && posts.length === 0 && (
              <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('profile.noPosts')}</p>
            )}

            {!postsPending && !postsError && posts.length > 0 && (
              <div className="space-y-6">
                {posts.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  )
}
