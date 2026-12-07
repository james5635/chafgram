import { useQuery } from '@apollo/client/react'
import { useI18n } from '../i18n'
import { StoryViewersDocument } from '../generated/graphql'
import type { ReactionType } from '../generated/types'
import { formatCreatedAt } from '../lib/post-mappers'
import { REACTION_OPTIONS } from '../lib/reactions'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet'
import { Skeleton } from './ui/skeleton'

function ReactionIcon({ type }: { type: ReactionType | null }) {
  const Icon = REACTION_OPTIONS.find((option) => option.type === type)?.icon
  return Icon ? <Icon aria-hidden="true" className="size-4 text-[var(--lagoon-deep)]" /> : null
}

/** Author-only view of who watched a story; polls while open. */
export default function StoryViewersSheet({
  storyId,
  open,
  onOpenChange,
}: {
  storyId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t, language } = useI18n()
  const { data, loading } = useQuery(StoryViewersDocument, {
    variables: { storyId },
    skip: !open,
    pollInterval: open ? 5000 : 0,
    fetchPolicy: 'network-only',
  })
  const viewers = data?.storyViewers ?? []

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto w-full max-w-md rounded-t-xl">
        <SheetHeader>
          <SheetTitle>{t('stories.viewers')}</SheetTitle>
          <SheetDescription>
            {viewers.length > 0 ? t('stories.viewerCount', { n: viewers.length }) : t('stories.noViewers')}
          </SheetDescription>
        </SheetHeader>

        <ul className="m-0 flex max-h-[50vh] list-none flex-col gap-1 overflow-y-auto p-4 pt-0">
          {loading && viewers.length === 0 && (
            <li><Skeleton className="h-12 w-full" /></li>
          )}
          {!loading && viewers.length === 0 && (
            <li className="py-6 text-center text-sm text-[var(--sea-ink-soft)]">{t('stories.noViewers')}</li>
          )}
          {viewers.map((viewer) => (
            <li key={viewer.member.id} className="flex items-center gap-3 py-1.5">
              <Avatar className="size-9" aria-label={viewer.member.displayName}>
                {viewer.member.avatarUrl && (
                  <AvatarImage src={viewer.member.avatarUrl} alt={viewer.member.displayName} />
                )}
                <AvatarFallback name={viewer.member.displayName} seed={viewer.member.username} />
              </Avatar>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--sea-ink)]">
                {viewer.member.displayName}
              </span>
              <span className="text-xs text-[var(--sea-ink-soft)]">
                {formatCreatedAt(viewer.viewedAt, language)}
              </span>
              <ReactionIcon type={viewer.reaction} />
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  )
}
