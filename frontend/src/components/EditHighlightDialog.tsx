import { useRef, useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { Upload } from 'lucide-react'
import { useI18n } from '../i18n'
import {
  ClearHighlightCoverDocument,
  DeleteHighlightDocument,
  HighlightPlaybackDocument,
  HighlightsDocument,
  UpdateHighlightDocument,
} from '../generated/graphql'
import type { HighlightsQuery } from '../generated/graphql'
import { uploadMedia } from '../lib/media-upload-client'
import { Alert, AlertDescription } from './ui/alert'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Field, FieldGroup, FieldLabel } from './ui/field'
import { Input } from './ui/input'
import { Skeleton } from './ui/skeleton'

type HighlightItem = HighlightsQuery['highlights'][number]

/** Edit a highlight's title and cover, or delete it. Owner-only server-side. */
export default function EditHighlightDialog({
  highlight,
  username,
  open,
  onOpenChange,
}: {
  highlight: HighlightItem
  username: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const fileInput = useRef<HTMLInputElement>(null)
  const { data, loading } = useQuery(HighlightPlaybackDocument, {
    variables: { id: highlight.id },
    skip: !open,
  })
  const refetch = [{ query: HighlightsDocument, variables: { username } }]
  const [update] = useMutation(UpdateHighlightDocument, { refetchQueries: refetch })
  const [clearCover] = useMutation(ClearHighlightCoverDocument, { refetchQueries: refetch })
  const [remove] = useMutation(DeleteHighlightDocument, { refetchQueries: refetch })
  const [title, setTitle] = useState(highlight.title)
  const [coverStoryId, setCoverStoryId] = useState<string | null>(highlight.coverStoryId)
  const [coverMediaId, setCoverMediaId] = useState<string | null>(highlight.coverMediaId)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const stories = data?.highlight.stories ?? []

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await update({
        variables: {
          id: highlight.id,
          title: title.trim(),
          ...(coverStoryId ? { coverStoryId } : coverMediaId ? { coverMediaId } : {}),
        },
      })
      onOpenChange(false)
    } catch {
      setError(t('highlights.saveFailed'))
    } finally {
      setBusy(false)
    }
  }

  async function uploadCover(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    setError(null)
    try {
      const asset = await uploadMedia(file, { onProgress: () => {} })
      setCoverMediaId(String(asset.id))
      setCoverStoryId(null)
    } catch {
      setError(t('highlights.saveFailed'))
    }
  }

  async function resetCover() {
    setError(null)
    try {
      await clearCover({ variables: { id: highlight.id } })
      setCoverStoryId(null)
      setCoverMediaId(null)
    } catch {
      setError(t('highlights.saveFailed'))
    }
  }

  async function confirmDelete() {
    setError(null)
    try {
      await remove({ variables: { id: highlight.id } })
      onOpenChange(false)
    } catch {
      setError(t('highlights.saveFailed'))
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('highlights.editTitle')}</DialogTitle>
            <DialogDescription className="sr-only">{t('highlights.editTitle')}</DialogDescription>
          </DialogHeader>

          <form onSubmit={(event) => void save(event)} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="highlight-title">{t('highlights.title')}</FieldLabel>
                <Input
                  id="highlight-title"
                  value={title}
                  maxLength={50}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </Field>
            </FieldGroup>

            {loading && <Skeleton className="h-16 w-full" />}
            {!loading && stories.length > 0 && (
              <div>
                <p className="island-kicker m-0 mb-2">{t('highlights.cover')}</p>
                <ul className="m-0 flex list-none gap-2 overflow-x-auto p-0">
                  {stories.map((story, index) => (
                    <li key={story.id}>
                      <label className="flex cursor-pointer flex-col items-center gap-1">
                        <input
                          type="radio"
                          name="highlight-cover"
                          checked={coverStoryId === story.id}
                          onChange={() => {
                            setCoverStoryId(story.id)
                            setCoverMediaId(null)
                          }}
                        />
                        <span className="block size-12 overflow-hidden rounded-md border border-[var(--line)]">
                          {story.mediaKind === 'video' ? (
                            <video src={story.mediaUrl} muted className="size-full object-cover" />
                          ) : (
                            <img src={story.mediaUrl} alt="" className="size-full object-cover" />
                          )}
                        </span>
                        <span className="text-[0.65rem]">{t('highlights.storyN', { n: index + 1 })}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label={t('highlights.uploadCover')}
              onChange={(event) => {
                void uploadCover(event.target.files)
                event.target.value = ''
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => fileInput.current?.click()}>
                <Upload aria-hidden="true" />
                {t('highlights.uploadCover')}
              </Button>
              <Button type="button" variant="ghost" onClick={() => void resetCover()}>
                {t('highlights.resetCover')}
              </Button>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter className="gap-2">
              <Button type="button" variant="destructive" onClick={() => setConfirmOpen(true)}>
                {t('highlights.deleteHighlight')}
              </Button>
              <Button type="submit" disabled={busy || !title.trim()}>
                {t('highlights.save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('highlights.deleteTitle')}</DialogTitle>
            <DialogDescription>{t('highlights.deleteBody')}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>
              {t('post.cancel')}
            </Button>
            <Button type="button" variant="destructive" onClick={() => void confirmDelete()}>
              {t('highlights.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
