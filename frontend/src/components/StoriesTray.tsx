import { useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useI18n } from '../i18n'
import { StoryTrayDocument } from '../generated/graphql'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'
import { Skeleton } from './ui/skeleton'
import CreateStoryDialog from './CreateStoryDialog'
import StoryViewer from './StoryViewer'

function ringClass(hasUnseen: boolean) {
  return hasUnseen
    ? 'bg-[linear-gradient(135deg,var(--brand),var(--lagoon))]'
    : 'bg-[var(--line)]'
}

/** Ephemeral stories tray at the top of the Home feed. */
export default function StoriesTray() {
  const { t } = useI18n()
  const { data, loading, refetch } = useQuery(StoryTrayDocument)
  const [createOpen, setCreateOpen] = useState(false)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const groups = data?.storyTray ?? []
  const selfIndex = groups.findIndex((group) => group.isSelf)
  const selfGroup = selfIndex >= 0 ? groups[selfIndex] : null
  const viewingIndex = viewingId ? groups.findIndex((group) => group.member.id === viewingId) : -1

  if (loading && groups.length === 0) {
    return <Skeleton className="island-shell h-24 rounded-xl" />
  }

  return (
    <>
      <section aria-label={t('stories.title')} className="island-shell mb-4 rounded-xl p-3">
        {groups.length === 0 ? (
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setCreateOpen(true)}
              aria-label={t('stories.create')}
              className="size-12 rounded-full border-2 border-dashed border-[var(--line)]"
            >
              <Plus aria-hidden="true" />
            </Button>
            <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('stories.empty')}</p>
          </div>
        ) : (
          <ul className="m-0 flex list-none gap-4 overflow-x-auto p-0">
            <li className="relative flex w-16 shrink-0 flex-col items-center gap-1">
              {selfGroup ? (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => setViewingId(selfGroup.member.id)}
                    className={`h-auto min-h-0 w-auto rounded-full p-0.5 hover:bg-transparent ${ringClass(selfGroup.hasUnseen)}`}
                    aria-label={t('stories.open', { name: selfGroup.member.displayName })}
                  >
                    <Avatar className="size-14 border-2 border-[var(--surface)]" aria-hidden="true">
                      {selfGroup.member.avatarUrl && <AvatarImage src={selfGroup.member.avatarUrl} alt="" />}
                      <AvatarFallback name={selfGroup.member.displayName} seed={selfGroup.member.username} />
                    </Avatar>
                  </Button>
                  <Button
                    size="icon-xs"
                    onClick={() => setCreateOpen(true)}
                    aria-label={t('stories.create')}
                    className="absolute right-0 top-10 size-5 rounded-full border border-[var(--surface)] bg-[var(--brand)] text-white"
                  >
                    <Plus className="size-3" aria-hidden="true" />
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(true)}
                  aria-label={t('stories.create')}
                  className="size-14 rounded-full border-2 border-dashed border-[var(--line)] p-0"
                >
                  <Plus aria-hidden="true" />
                </Button>
              )}
              <span className="w-full truncate text-center text-xs text-[var(--sea-ink-soft)]">
                {t('stories.yourStory')}
              </span>
            </li>

            {groups.map((group) => group.isSelf ? null : (
              <li key={group.member.id} className="flex w-16 shrink-0 flex-col items-center gap-1">
                <Button
                  variant="ghost"
                  onClick={() => setViewingId(group.member.id)}
                  className={`h-auto min-h-0 w-auto rounded-full p-0.5 hover:bg-transparent ${ringClass(group.hasUnseen)}`}
                  aria-label={t('stories.open', { name: group.member.displayName })}
                >
                  <Avatar className="size-14 border-2 border-[var(--surface)]" aria-hidden="true">
                    {group.member.avatarUrl && <AvatarImage src={group.member.avatarUrl} alt="" />}
                    <AvatarFallback name={group.member.displayName} seed={group.member.username} />
                  </Avatar>
                </Button>
                <span className="w-full truncate text-center text-xs text-[var(--sea-ink-soft)]">
                  {group.member.displayName}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CreateStoryDialog open={createOpen} onOpenChange={setCreateOpen} />
      {viewingIndex >= 0 && (
        <StoryViewer
          groups={groups}
          initialGroup={viewingIndex}
          onClose={() => {
            setViewingId(null)
            // The ring updates behind the overlay; refetch only after it closes.
            void refetch()
          }}
        />
      )}
    </>
  )
}
