import { useQuery } from '@apollo/client/react'
import { createFileRoute, Link, useNavigate, useParams } from '@tanstack/react-router'
import StoryViewer from '../components/StoryViewer'
import { Skeleton } from '@/components/ui/skeleton'
import { StoryDocument } from '../generated/graphql'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/story/$storyId')({
  component: StoryPermalink,
})

/** One story by id: the target of a DM story card or share link. */
export function StoryPermalink() {
  const { storyId } = useParams({ from: '/story/$storyId' })
  const { t } = useI18n()
  const navigate = useNavigate()
  const { data, loading, error } = useQuery(StoryDocument, {
    variables: { id: storyId },
    fetchPolicy: 'network-only',
  })
  const { me } = useSessionGuard()
  const story = data?.story

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <Skeleton className="h-64 w-full max-w-md rounded-xl" />
      </div>
    )
  }

  if (error || !story) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('stories.unavailable')}</p>
        <Link to="/" className="text-sm font-semibold text-[var(--lagoon-deep)] no-underline">
          {t('nav.home')}
        </Link>
      </div>
    )
  }

  return (
    <StoryViewer
      groups={[{
        member: story.author,
        hasUnseen: false,
        isSelf: me?.id === story.author.id,
        stories: [story],
      }]}
      initialGroup={0}
      onClose={() => navigate({ to: '/' })}
    />
  )
}
