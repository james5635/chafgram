import { useQuery } from '@apollo/client/react'
import { createFileRoute, Link, useParams } from '@tanstack/react-router'
import AppShell from '../components/AppShell'
import PostCard from '../components/PostCard'
import { Skeleton } from '@/components/ui/skeleton'
import { PostByIdDocument } from '../generated/graphql'
import { toPostCardData } from '../lib/post-mappers'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/post/$postId')({
  component: PostDetail,
})

/** One post by id: the canonical target of a shared link. */
export function PostDetail() {
  const { postId } = useParams({ from: '/post/$postId' })
  const { t, language } = useI18n()
  const { data, loading } = useQuery(PostByIdDocument, { variables: { id: postId } })
  const post = data?.post

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8 pt-6">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--sea-ink-soft)] no-underline transition hover:text-[var(--sea-ink)]"
        >
          ← {t('post.back')}
        </Link>
        {loading && <Skeleton className="island-shell h-48 rounded-xl" />}
        {!loading && !post && (
          <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('post.notAvailable')}</p>
        )}
        {post && <PostCard post={toPostCardData(post, language)} />}
      </div>
    </AppShell>
  )
}
