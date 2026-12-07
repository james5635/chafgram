import { useEffect, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { useI18n } from '../i18n'
import { ReplyToStoryDocument } from '../generated/graphql'
import type { StoryTrayQuery } from '../generated/graphql'
import { Alert, AlertDescription } from './ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet'
import { Textarea } from './ui/textarea'
import { toast } from './ui/toast'

type StoryItem = StoryTrayQuery['storyTray'][number]['stories'][number]

/** Reply to a story over the viewer; the DM references the story, not its bytes. */
export default function StoryReplySheet({
  story,
  open,
  onOpenChange,
}: {
  story: StoryItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [reply, { loading }] = useMutation(ReplyToStoryDocument)

  useEffect(() => {
    if (open) {
      setDraft(`@${story.author.username} `)
      setError(null)
    }
  }, [open, story.author.username])

  async function send(event: React.FormEvent) {
    event.preventDefault()
    if (!draft.trim() || loading) return
    try {
      await reply({
        variables: { userId: story.author.id, body: draft.trim(), storyId: story.id },
      })
      toast.add({ title: t('stories.replySent') })
      onOpenChange(false)
    } catch {
      setError(t('stories.replyFailed'))
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto w-full max-w-md rounded-t-xl">
        <SheetHeader>
          <SheetTitle>{t('stories.reply')}</SheetTitle>
          <SheetDescription className="sr-only">{t('stories.reply')}</SheetDescription>
        </SheetHeader>

        <form onSubmit={(event) => void send(event)} className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <Avatar className="size-8" aria-label={story.author.displayName}>
              {story.author.avatarUrl && <AvatarImage src={story.author.avatarUrl} alt={story.author.displayName} />}
              <AvatarFallback name={story.author.displayName} seed={story.author.username} />
            </Avatar>
            <span className="text-sm font-semibold text-[var(--sea-ink)]">{story.author.displayName}</span>
            <span className="ml-auto h-12 w-9 overflow-hidden rounded border border-[var(--line)]">
              {story.mediaKind === 'video' ? (
                <video src={story.mediaUrl} muted className="h-full w-full object-cover" />
              ) : (
                <img src={story.mediaUrl} alt="" className="h-full w-full object-cover" />
              )}
            </span>
          </div>

          <Textarea
            aria-label={t('stories.replyPlaceholder')}
            placeholder={t('stories.replyPlaceholder')}
            value={draft}
            rows={2}
            onChange={(event) => setDraft(event.target.value)}
          />

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" disabled={!draft.trim() || loading} className="self-end">
            {t('stories.send')}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  )
}
