import { useMutation, useQuery } from '@apollo/client/react'
import { createFileRoute } from '@tanstack/react-router'
import AppShell from '../components/AppShell'
import ComposerPost from '../components/ComposerPost'
import StoriesTray from '../components/StoriesTray'
import PostCard from '../components/PostCard'
import RightRail from '../components/RightRail'
import { CreatePostDocument, FollowingFeedDocument } from '../generated/graphql'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { toPostCardData } from '../lib/post-mappers'
import type { ComposerMedia } from '../components/Composer'
import { useI18n } from '../i18n'
import type { PostVisibility } from '../generated/types'

export const Route = createFileRoute('/')({
  component: Home,
})

export function Home() {
  const { me, loading: sessionLoading } = useSessionGuard()
  const { t, te, language } = useI18n()
  const { data, loading, error } = useQuery(FollowingFeedDocument, {
    variables: { first: 20 },
    skip: !me,
  })
  const [createPost] = useMutation(CreatePostDocument, {
    refetchQueries: [FollowingFeedDocument],
  })

  const posts = (data?.followingFeed?.posts ?? []).map((post) => toPostCardData(post, language))

  // Let the error propagate: the composer modal shows it inline (the page behind
  // the dialog is inert, so a page-level alert would be unreachable).
  async function publish(body: string, media?: ComposerMedia, visibility: PostVisibility = 'PUBLIC'): Promise<boolean> {
    await createPost({
      variables: {
        type: media?.type ?? 'NOTE',
        body,
        mediaIds: media?.mediaIds.length ? media.mediaIds : null,
        visibility,
      },
    })
    return true
  }

  // Signed-out visitors go to /welcome from the session guard; never paint the
  // app shell for them first.
  if (!me) {
    return <div className="min-h-dvh bg-[var(--bg-base)]" aria-busy={sessionLoading} />
  }

  return (
    <AppShell rightRail={<RightRail />}>
      <div className="px-4 pb-8 pt-1 sm:pt-2">
        <div className="page-wrap">
          <div className="mb-4">
            <ComposerPost
              member={{
                name: me.displayName,
                username: me.username,
                initials: me.displayName.slice(0, 2).toUpperCase(),
                avatar: me.avatarUrl ?? undefined,
              }}
              onSubmit={publish}
            />
          </div>

          <StoriesTray />

          <section className="mt-8 space-y-6" aria-busy={loading}>
            {error && (
              <div className="rounded-2xl border border-[rgba(196,71,71,0.3)] bg-[rgba(196,71,71,0.1)] p-5 text-sm text-[var(--danger-ink)]">
                {t('feed.couldNotLoad')} {te(error)}
              </div>
            )}

            {loading && !data && (
              <>
                {[0, 1, 2].map((n) => (
                  <Skeleton key={n} className="island-shell h-48 rounded-xl" />
                ))}
              </>
            )}

            {!loading && !error && posts.length === 0 && (
              <Empty className="island-shell rounded-xl p-8 text-center">
                <EmptyHeader>
                  <EmptyTitle className="island-kicker mb-2">{t('feed.nothingHere')}</EmptyTitle>
                  <EmptyDescription className="m-0 text-sm text-[var(--sea-ink-soft)]">
                    {t('feed.followHint')}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}

            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </section>
        </div>
      </div>
    </AppShell>
  )
}
