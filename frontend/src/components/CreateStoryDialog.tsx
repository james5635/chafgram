import { useEffect, useRef, useState } from 'react'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { CloseFriendsDocument, CreateStoryDocument, MediaAssetStatusDocument, StoryTrayDocument } from '../generated/graphql'
import type { StoryAudience } from '../generated/types'
import { uploadMedia } from '../lib/media-upload-client'
import { waitForMediaReady } from '../lib/media-readiness'
import { saveStoryToDevice } from '../lib/save-story'
import { serializeOverlay } from '../lib/story-overlays'
import { useStoryEditor } from '../hooks/useStoryEditor'
import { BusyOverlay } from './BusyOverlay'
import UploadProgress from './UploadProgress'
import StoryEditor from './StoryEditor'
import StoryAudiencePickerSheet from './StoryAudiencePickerSheet'
import CloseFriendsManager from './CloseFriendsManager'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet'
import type { AudienceMember } from './StoryAudiencePickerSheet'
import { Alert, AlertDescription } from './ui/alert'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Field, FieldGroup, FieldLabel } from './ui/field'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'

interface Picked {
  file: File
  url: string
}

/** Story composer: one image or video and its audience. */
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
  const cameraInput = useRef<HTMLInputElement>(null)
  const objectUrls = useRef<Set<string>>(new Set())
  const [picked, setPicked] = useState<Picked | null>(null)
  const [audience, setAudience] = useState<StoryAudience>('FOLLOWERS')
  const [audienceMembers, setAudienceMembers] = useState<AudienceMember[]>([])
  const [audiencePickerOpen, setAudiencePickerOpen] = useState(false)
  const [closeFriendsOpen, setCloseFriendsOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ label: string; percentage: number | null } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [createStory] = useMutation(CreateStoryDocument)
  const editor = useStoryEditor()
  const { data: closeFriendsData, refetch: refetchCloseFriends } = useQuery(CloseFriendsDocument, {
    skip: audience !== 'CLOSE_FRIENDS',
  })
  const closeFriendsCount = closeFriendsData?.closeFriends.length ?? 0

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
    editor.reset()
    const url = URL.createObjectURL(file)
    objectUrls.current.add(url)
    setPicked({ file, url })
  }

  function removePicked() {
    if (picked) release(picked.url)
    editor.reset()
    setPicked(null)
  }

  async function saveToDevice() {
    if (!picked) return
    try {
      await saveStoryToDevice({
        fileUrl: picked.url,
        fileName: picked.file.name,
        mimeType: picked.file.type,
        overlay: editor.overlay,
      })
    } catch {
      setError(t('stories.saveFailed'))
    }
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
        variables: {
          mediaId,
          audience,
          overlays: serializeOverlay(editor.overlay),
          ...(audience === 'CUSTOM' ? { audienceMemberIds: audienceMembers.map((member) => member.id) } : {}),
        },
        refetchQueries: [StoryTrayDocument],
      })
      release(picked.url)
      setPicked(null)
      setAudience('FOLLOWERS')
      setAudienceMembers([])
      editor.reset()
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
            <input
              ref={cameraInput}
              type="file"
              accept="image/*,video/*"
              capture="environment"
              className="hidden"
              aria-label={t('stories.camera')}
              onChange={(event) => {
                pick(event.target.files)
                event.target.value = ''
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="justify-start gap-2"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
              >
                <ImagePlus aria-hidden="true" />
                {t('stories.pickMedia')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="justify-start gap-2"
                disabled={busy}
                onClick={() => cameraInput.current?.click()}
              >
                <Camera aria-hidden="true" />
                {t('stories.cameraButton')}
              </Button>
            </div>
            <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('stories.pickHint')}</p>

            {picked && (
              <div className="relative">
                <StoryEditor
                  mediaUrl={picked.url}
                  mediaKind={picked.file.type.startsWith('video/') ? 'video' : 'image'}
                  editor={editor}
                />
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
                <FieldLabel>{t('stories.audience')}</FieldLabel>
                <ToggleGroup
                  value={[audience]}
                  onValueChange={(value) => {
                    const next = Array.isArray(value) ? value[0] : value
                    if (next === 'FOLLOWERS' || next === 'ONLY_ME' || next === 'CUSTOM' || next === 'CLOSE_FRIENDS') setAudience(next)
                  }}
                  aria-label={t('stories.audience')}
                  className="flex gap-2"
                >
                  <ToggleGroupItem value="FOLLOWERS" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">
                    {t('stories.audience.followers')}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="CLOSE_FRIENDS" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">
                    {t('stories.audience.closeFriends')}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="CUSTOM" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">
                    {t('stories.audience.custom')}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="ONLY_ME" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">
                    {t('stories.audience.onlyMe')}
                  </ToggleGroupItem>
                </ToggleGroup>
                {audience === 'CLOSE_FRIENDS' && closeFriendsCount === 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('stories.audienceEmptyCloseFriends')}</p>
                    <Button type="button" variant="outline" onClick={() => setCloseFriendsOpen(true)}>
                      {t('stories.manageCloseFriends')}
                    </Button>
                  </div>
                )}
                {audience === 'CUSTOM' && (
                  <div className="mt-2 flex items-center gap-2">
                    <Button type="button" variant="outline" onClick={() => setAudiencePickerOpen(true)}>
                      {t('stories.chooseMembers')}
                    </Button>
                    <span className="text-xs text-[var(--sea-ink-soft)]">
                      {t('stories.audienceSummary', { n: audienceMembers.length })}
                    </span>
                  </div>
                )}
              </Field>
            </FieldGroup>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => void saveToDevice()} disabled={!picked || busy}>
                {t('stories.saveToDevice')}
              </Button>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
                {t('profile.cancel')}
              </Button>
              <Button type="submit" disabled={!picked || busy || editor.limitReached
                || (audience === 'CUSTOM' && audienceMembers.length === 0)
                || (audience === 'CLOSE_FRIENDS' && closeFriendsCount === 0)}>
                {busy ? t('stories.sharing') : t('stories.shareToStory')}
              </Button>
            </div>
          </form>
        </div>

        <Sheet open={closeFriendsOpen} onOpenChange={(open) => {
          setCloseFriendsOpen(open)
          if (!open) void refetchCloseFriends()
        }}>
          <SheetContent side="bottom" className="mx-auto flex max-h-[80vh] w-full max-w-md flex-col rounded-t-xl">
            <SheetHeader>
              <SheetTitle>{t('closeFriends.title')}</SheetTitle>
              <SheetDescription className="sr-only">{t('closeFriends.title')}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <CloseFriendsManager />
            </div>
          </SheetContent>
        </Sheet>

        <StoryAudiencePickerSheet
          open={audiencePickerOpen}
          onOpenChange={setAudiencePickerOpen}
          selected={audienceMembers}
          onSelectedChange={setAudienceMembers}
        />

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
