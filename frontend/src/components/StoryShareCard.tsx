import { Link } from '@tanstack/react-router'
import { useI18n } from '../i18n'
import type { MessagesQuery } from '../generated/graphql'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'

type SharedStory = NonNullable<MessagesQuery['messages'][number]['sharedStory']>

/** A story referenced inside a DM; metadata only, the permalink re-checks access. */
export default function StoryShareCard({ story }: { story: SharedStory }) {
  const { t } = useI18n()

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3">
      <span className="flex items-center gap-2">
        <Avatar className="size-6" aria-label={story.author.displayName}>
          {story.author.avatarUrl && <AvatarImage src={story.author.avatarUrl} alt={story.author.displayName} />}
          <AvatarFallback name={story.author.displayName} seed={story.author.username} />
        </Avatar>
        <span className="text-xs font-semibold text-[var(--sea-ink)]">{story.author.displayName}</span>
      </span>
      {story.expired ? (
        <span className="text-sm text-[var(--sea-ink-soft)]">{t('stories.storyExpired')}</span>
      ) : (
        <Link
          to="/story/$storyId"
          params={{ storyId: story.id }}
          className="text-xs font-semibold text-[var(--lagoon-deep)] no-underline"
        >
          {t('stories.viewStory')}
        </Link>
      )}
    </div>
  )
}
