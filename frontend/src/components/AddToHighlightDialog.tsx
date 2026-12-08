import { useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { useI18n } from '../i18n'
import {
  AddStoryToHighlightDocument,
  CreateHighlightDocument,
  HighlightsDocument,
} from '../generated/graphql'
import { Alert, AlertDescription } from './ui/alert'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'
import { Skeleton } from './ui/skeleton'
import { toast } from './ui/toast'

/** Add one of your stories to an existing highlight or a new one. */
export default function AddToHighlightDialog({
  storyId,
  username,
  open,
  onOpenChange,
}: {
  storyId: string
  username: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const { data, loading } = useQuery(HighlightsDocument, {
    variables: { username },
    skip: !open,
  })
  const [createHighlight] = useMutation(CreateHighlightDocument)
  const [addStory] = useMutation(AddStoryToHighlightDocument)
  const [selected, setSelected] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const highlights = data?.highlights ?? []

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy || (!selected && !title.trim())) return
    setBusy(true)
    setError(null)
    try {
      if (selected) {
        await addStory({ variables: { highlightId: selected, storyId } })
      } else {
        await createHighlight({ variables: { title: title.trim(), storyId } })
      }
      toast.add({ title: t('stories.highlightAdded') })
      setSelected(null)
      setTitle('')
      onOpenChange(false)
    } catch {
      setError(t('stories.highlightAddFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('stories.addToHighlight')}</DialogTitle>
          <DialogDescription>{t('stories.highlightWarning')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
          {loading && <Skeleton className="h-10 w-full" />}
          {!loading && highlights.length === 0 && (
            <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('stories.noHighlights')}</p>
          )}
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {highlights.map((highlight) => (
              <li key={highlight.id}>
                <Button
                  type="button"
                  variant={selected === highlight.id ? 'default' : 'outline'}
                  aria-pressed={selected === highlight.id}
                  onClick={() => setSelected(highlight.id === selected ? null : highlight.id)}
                  className="w-full justify-start"
                >
                  {highlight.title}
                </Button>
              </li>
            ))}
          </ul>

          <Input
            aria-label={t('stories.highlightTitle')}
            placeholder={t('stories.newHighlight')}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('post.cancel')}
            </Button>
            <Button type="submit" disabled={busy || (!selected && !title.trim())}>
              {t('stories.add')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
