import { useMutation, useQuery } from '@apollo/client/react'
import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import AppShell from '../components/AppShell'
import ComposerPost from '../components/ComposerPost'
import PostCard from '../components/PostCard'
import RightRail from '../components/RightRail'
import { CreatePostDocument, FollowingFeedDocument } from '../generated/graphql'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { toPostCardData } from '../lib/post-mappers'
import type { ComposerMedia } from '../components/Composer'

export const Route = createFileRoute('/')({
  component: Home,
})

export function Home() {
  const { me } = useSessionGuard()
  const [published, setPublished] = useState(false)
  const { data, loading, error } = useQuery(FollowingFeedDocument, {
    variables: { first: 20 },
  })
  const [createPost] = useMutation(CreatePostDocument, {
    refetchQueries: [FollowingFeedDocument],
  })

  const posts = (data?.followingFeed?.posts ?? []).map(toPostCardData)

  // Let the error propagate: the composer modal shows it inline (the page behind
  // the dialog is inert, so a page-level alert would be unreachable).
  async function publish(body: string, media?: ComposerMedia): Promise<boolean> {
    setPublished(false)
    await createPost({
      variables: {
        type: media?.type ?? 'NOTE',
        body,
        mediaIds: media?.mediaIds.length ? media.mediaIds : null,
      },
    })
    setPublished(true)
    return true
  }

  return (
    <AppShell rightRail={<RightRail />}>
      <div className="px-4 pb-8 pt-4 sm:pt-6">
        <div className="page-wrap">
          <ComposerPost
            member={{
              name: me?.displayName ?? 'You',
              username: me?.username ?? 'me',
              initials: me ? me.displayName.slice(0, 2).toUpperCase() : 'YD',
              avatar: undefined,
            }}
            onSubmit={publish}
          />

          {/* Permanently mounted so the live region is registered before its text arrives. */}
          <div
            role="status"
            aria-live="polite"
            className={
              published
                ? 'mt-4 rounded-xl border border-[var(--line)] bg-[var(--brand-light)] px-5 py-3 text-sm text-[var(--lagoon-deep)]'
                : 'sr-only'
            }
          >
            {published ? 'Post published.' : ''}
          </div>

          <section className="mt-8 space-y-6" aria-busy={loading}>
            {error && (
              <div className="rounded-2xl border border-[rgba(196,71,71,0.3)] bg-[rgba(196,71,71,0.1)] p-5 text-sm text-[#9f3030]">
                Could not load your feed: {error.message}
              </div>
            )}

            {loading && !data && (
              <>
                {[0, 1, 2].map((n) => (
                  <div key={n} className="island-shell h-48 animate-pulse rounded-xl" />
                ))}
              </>
            )}

            {!loading && !error && posts.length === 0 && (
              <div className="island-shell rounded-xl p-8 text-center">
                <p className="island-kicker mb-2">Nothing here yet</p>
                <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
                  Follow a few colleagues or be the first to share something with your workspace.
                </p>
              </div>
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
