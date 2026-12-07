import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { ImagePlus, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { CreateStoryDocument, StoryTrayDocument } from '../generated/graphql'
import type { StoryAudience } from '../generated/types'
import { uploadMedia } from '../lib/media-upload-client'
import { BusyOverlay } from './BusyOverlay'
import { Alert, AlertDescription } from './ui/alert'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Field, FieldGroup, FieldLabel } from './ui/field'
import { Textarea } from './ui/textarea'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'

const MAX_FILES = 10
const MAX_CAPTION = 220

interface Picked {
  file: File
  url: string
}

/** Multi-select story composer: media, caption and audience, one story per file. */
export default function CreateStoryDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const fileInput = useRef<HTMLInputElement>(null)
  const objectUrls = useRef<Set<string>>(new Set())
  const [files, setFiles] = useState<Picked[]>([])
  const [caption, setCaption] = useState('')
  const [audience, setAudience] = useState<StoryAudience>('FOLLOWERS')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [createStory] = useMutation(CreateStoryDocument)

  useEffect(() => () => {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url))
    objectUrls.current.clear()
  }, [])

  function release(url: string) {
    URL.revokeObjectURL(url)
    objectUrls.current.delete(url)
  }

  function addFiles(selected: FileList | null) {
    if (!selected) return
    const room = MAX_FILES - files.length
    const next = Array.from(selected).slice(0, room).map((file) => {
      const url = URL.createObjectURL(file)
      objectUrls.current.add(url)
      return { file, url }
    })
    setFiles((current) => [...current, ...next])
  }

  function removeFile(index: number) {
    const removed = files[index]
    if (removed) release(removed.url)
    setFiles((current) => current.filter((_, position) => position !== index))
  }

  async function share(event: React.FormEvent) {
    event.preventDefault()
    if (files.length === 0 || busy) return
    setBusy(true)
    setError(null)

    const mediaIds: string[] = []
    try {
      for (const item of files) {
        const uploaded = await uploadMedia(item.file, { onProgress: () => {} })
        mediaIds.push(String(uploaded.id))
      }
    } catch {
      setError(t('stories.uploadFailed'))
      setBusy(false)
      return
    }

    const posted = new Set<number>()
    try {
      for (let index = 0; index < mediaIds.length; index++) {
        await createStory({
          variables: { mediaId: mediaIds[index], caption: caption.trim() || null, audience },
          refetchQueries: [StoryTrayDocument],
        })
        posted.add(index)
      }
      files.forEach((item) => release(item.url))
      setFiles([])
      setCaption('')
      setAudience('FOLLOWERS')
      onOpenChange(false)
    } catch {
      setError(t('stories.createFailed'))
      // Keep only the unposted files so a retry cannot duplicate published stories.
      if (posted.size > 0) {
        files.forEach((item, index) => { if (posted.has(index)) release(item.url) })
        setFiles(files.filter((_, index) => !posted.has(index)))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <span className="sr-only" role="status" aria-live="polite">{busy ? t('stories.sharing') : ''}</span>
      <DialogContent className="relative sm:max-w-md" aria-busy={busy}>
        <div inert={busy ? true : undefined}>
          <DialogHeader>
            <DialogTitle>{t('stories.createTitle')}</DialogTitle>
            <DialogDescription className="sr-only">{t('stories.createTitle')}</DialogDescription>
          </DialogHeader>

          <form onSubmit={(event) => void share(event)} className="mt-4 flex flex-col gap-4">
            <input
              ref={fileInput}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              aria-label={t('stories.pickMedia')}
              onChange={(event) => {
                addFiles(event.target.files)
                event.target.value = ''
              }}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start gap-2"
              disabled={busy || files.length >= MAX_FILES}
              onClick={() => fileInput.current?.click()}
            >
              <ImagePlus aria-hidden="true" />
              {t('stories.pickMedia')}
            </Button>
            <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('stories.pickHint')}</p>

            {files.length > 0 && (
              <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0">
                {files.map((item, index) => (
                  <li key={item.url} className="relative aspect-square overflow-hidden rounded-lg border border-[var(--line)]">
                    {item.file.type.startsWith('video/') ? (
                      <video src={item.url} muted className="h-full w-full object-cover" />
                    ) : (
                      <img src={item.url} alt="" className="h-full w-full object-cover" />
                    )}
                    <button
                      type="button"
                      aria-label={t('stories.remove', { name: item.file.name })}
                      onClick={() => removeFile(index)}
                      className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"
                    >
                      <X className="size-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <FieldGroup>
              <Field>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="story-caption">{t('stories.caption')}</FieldLabel>
                  <span className="text-xs tabular-nums text-[var(--sea-ink-soft)]" aria-hidden="true">
                    {caption.length}/{MAX_CAPTION}
                  </span>
                </div>
                <Textarea
                  id="story-caption"
                  value={caption}
                  rows={2}
                  maxLength={MAX_CAPTION}
                  onChange={(event) => setCaption(event.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel>{t('stories.audience')}</FieldLabel>
                <ToggleGroup
                  value={[audience]}
                  onValueChange={(value) => {
                    const next = Array.isArray(value) ? value[0] : value
                    if (next === 'FOLLOWERS' || next === 'ONLY_ME') setAudience(next)
                  }}
                  aria-label={t('stories.audience')}
                  className="flex gap-2"
                >
                  <ToggleGroupItem value="FOLLOWERS" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">
                    {t('stories.audience.followers')}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="ONLY_ME" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">
                    {t('stories.audience.onlyMe')}
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>
            </FieldGroup>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
                {t('profile.cancel')}
              </Button>
              <Button type="submit" disabled={files.length === 0 || busy}>
                {busy ? t('stories.sharing') : t('stories.share')}
              </Button>
            </div>
          </form>
        </div>

        {busy && <BusyOverlay label={t('stories.sharing')} />}
      </DialogContent>
    </Dialog>
  )
}
