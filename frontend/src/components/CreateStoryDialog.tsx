import { useEffect, useRef, useState } from 'react'
import { useApolloClient, useMutation } from '@apollo/client/react'
import { ImagePlus, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { CreateStoryDocument, MediaAssetStatusDocument, StoryTrayDocument } from '../generated/graphql'
import type { StoryAudience } from '../generated/types'
import { uploadMedia } from '../lib/media-upload-client'
import { waitForMediaReady } from '../lib/media-readiness'
import { BusyOverlay } from './BusyOverlay'
import UploadProgress from './UploadProgress'
import { Alert, AlertDescription } from './ui/alert'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Field, FieldGroup, FieldLabel } from './ui/field'
import { Textarea } from './ui/textarea'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'

const MAX_CAPTION = 220

interface Picked {
  file: File
  url: string
}

/** Story composer: one image or video, caption and audience. */
export default function CreateStoryDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const client = useApolloClient()
  const fileInput = useRef<HTMLInputElement>(null)
  const objectUrls = useRef<Set<string>>(new Set())
  const [picked, setPicked] = useState<Picked | null>(null)
  const [caption, setCaption] = useState('')
  const [audience, setAudience] = useState<StoryAudience>('FOLLOWERS')
  const [busy, setBusy] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ label: string; percentage: number | null } | null>(null)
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

  function pick(selected: FileList | null) {
    const file = selected?.[0]
    if (!file) return
    // One story carries one media item: a new pick replaces the old one.
    if (picked) release(picked.url)
    const url = URL.createObjectURL(file)
    objectUrls.current.add(url)
    setPicked({ file, url })
  }

  function removePicked() {
    if (picked) release(picked.url)
    setPicked(null)
  }

  async function share(event: React.FormEvent) {
    event.preventDefault()
    if (!picked || busy) return
    setBusy(true)
    setError(null)

    let mediaId: string
    let processing = false
    try {
      const uploaded = await uploadMedia(picked.file, {
        onProgress: (progress) => setUploadProgress({
          label: t('composer.uploading', { name: picked.file.name }),
          percentage: progress.percentage,
        }),
      })
      mediaId = String(uploaded.id)
      // Videos keep transcoding after the upload response; only attach a ready asset.
      if ((uploaded.status ?? 'ready').toLowerCase() !== 'ready') {
        processing = true
        await waitForMediaReady(async (id) => {
          const result = await client.query({
            query: MediaAssetStatusDocument,
            variables: { id },
            fetchPolicy: 'network-only',
          })
          const status = result.data?.mediaAsset.status
          if (!status) throw new Error('Media status unavailable')
          return status
        }, mediaId)
        processing = false
      }
    } catch {
      setError(t(processing ? 'stories.mediaNotReady' : 'stories.uploadFailed'))
      setBusy(false)
      return
    } finally {
      setUploadProgress(null)
    }

    try {
      await createStory({
        variables: { mediaId, caption: caption.trim() || null, audience },
        refetchQueries: [StoryTrayDocument],
      })
      release(picked.url)
      setPicked(null)
      setCaption('')
      setAudience('FOLLOWERS')
      onOpenChange(false)
    } catch {
      // Keep the selection so a retry does not have to pick the file again.
      setError(t('stories.createFailed'))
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
              className="hidden"
              aria-label={t('stories.pickMedia')}
              onChange={(event) => {
                pick(event.target.files)
                event.target.value = ''
              }}
            />
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start gap-2"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              <ImagePlus aria-hidden="true" />
              {t('stories.pickMedia')}
            </Button>
            <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('stories.pickHint')}</p>

            {picked && (
              <div className="relative aspect-video overflow-hidden rounded-lg border border-[var(--line)]">
                {picked.file.type.startsWith('video/') ? (
                  <video src={picked.url} muted className="h-full w-full object-cover" />
                ) : (
                  <img src={picked.url} alt="" className="h-full w-full object-cover" />
                )}
                <Button
                  type="button"
                  size="icon-xs"
                  aria-label={t('stories.remove', { name: picked.file.name })}
                  onClick={removePicked}
                  className="absolute right-1 top-1 rounded-full bg-black/60 text-white hover:bg-black/70 hover:text-white"
                >
                  <X className="size-3" aria-hidden="true" />
                </Button>
              </div>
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
              <Button type="submit" disabled={!picked || busy}>
                {busy ? t('stories.sharing') : t('stories.share')}
              </Button>
            </div>
          </form>
        </div>

        {uploadProgress && (
          <div className="relative z-20">
            <UploadProgress label={uploadProgress.label} percentage={uploadProgress.percentage} />
          </div>
        )}

        {busy && <BusyOverlay label={t('stories.sharing')} />}
      </DialogContent>
    </Dialog>
  )
}
