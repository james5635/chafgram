import { useEffect, useMemo, useRef, useState } from 'react'
import { Image, Video, Heart, BarChart2, X } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { uploadMedia } from '@/lib/media-upload-client'
import { postTypeFor } from '@/lib/media'
import { BusyOverlay } from './BusyOverlay'
import UploadProgress from './UploadProgress'
import { useBusy } from '../hooks/useBusy'
import { useI18n } from '../i18n'
import type { PostVisibility } from '@/generated/types'

const CHIPS = [
  { label: 'composer.photo', color: 'var(--brand)', icon: Image, kind: 'PHOTO' as const },
  { label: 'composer.video', color: 'var(--brand)', icon: Video, kind: 'VIDEO' as const },
  { label: 'composer.feeling', color: 'var(--brand)', icon: Heart, kind: undefined },
  { label: 'composer.poll', color: 'var(--brand)', icon: BarChart2, kind: undefined },
]

export interface ComposerMedia {
  mediaIds: string[]
  type: 'PHOTO' | 'VIDEO'
}

interface ComposerProps {
  member: { name: string; username: string; avatar?: string; initials?: string }
  /** Called with media info only when the composer has uploaded attachments. */
  onSubmit?: (body: string, media?: ComposerMedia, visibility?: PostVisibility) => Promise<boolean> | boolean
  /** Render without the outer island card — used when embedded in a dialog shell. */
  bare?: boolean
}

export default function Composer({ member, onSubmit, bare = false }: ComposerProps) {
  const { t, te } = useI18n()
  const [body, setBody] = useState('')
  const [visibility, setVisibility] = useState<PostVisibility>('PUBLIC')
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<{ label: string; percentage: number | null } | null>(null)
  const { busy, run } = useBusy()
  const busyLabel = t('composer.posting')
  const photoInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const uploadController = useRef<AbortController | null>(null)

  const previews = useMemo(
    () => files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })),
    [files],
  )

  useEffect(() => () => previews.forEach((preview) => URL.revokeObjectURL(preview.url)), [previews])
  useEffect(() => () => uploadController.current?.abort(), [])

  function addFiles(selected: FileList | null) {
    if (!selected?.length) return
    setError(null)
    setFiles((current) => [...current, ...Array.from(selected)])
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, i) => i !== index))
  }

  async function handleSubmit() {
    const text = body.trim()
    if ((!text && files.length === 0) || !onSubmit || uploading || busy || uploadController.current) return

    setError(null)
    let media: ComposerMedia | undefined
    if (files.length > 0) {
      const controller = new AbortController()
      uploadController.current = controller
      setUploading(true)
      try {
        const mediaIds: string[] = []
        const totalBytes = files.reduce((total, file) => total + file.size, 0)
        let completedBytes = 0
        for (const file of files) {
          const asset = await uploadMedia(file, {
            signal: controller.signal,
            onProgress: (progress) => {
              const percentage = progress.percentage === null || totalBytes === 0
                ? null
                : Math.round((completedBytes + Math.min(file.size, progress.loaded)) / totalBytes * 100)
              setUploadProgress({ label: t('composer.uploading', { name: file.name }), percentage })
            },
          })
          if (controller.signal.aborted) return
          mediaIds.push(asset.id)
          completedBytes += file.size
        }
        if (controller.signal.aborted) return
        media = {
          mediaIds,
          type: files.some((file) => postTypeFor(file) === 'VIDEO') ? 'VIDEO' : 'PHOTO',
        }
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(te(cause))
        }
        return
      } finally {
        if (uploadController.current === controller) uploadController.current = null
        if (!controller.signal.aborted) setUploading(false)
        setUploadProgress(null)
      }
    }

    await run(async () => {
      try {
        const published = media ? await onSubmit(text, media, visibility) : await onSubmit(text, undefined, visibility)
        if (published) {
          setBody('')
          setFiles([])
        }
      } catch (cause) {
        setError(te(cause))
      }
    })
  }

  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">{busy ? busyLabel : ''}</span>
      <section
        className={bare
          ? 'relative overflow-hidden'
          : 'island-shell rise-in relative overflow-hidden rounded-xl border border-[var(--line)] bg-white shadow-sm'}
        aria-busy={busy}
      >
        <div inert={busy ? true : undefined}>
          <div className="flex items-center gap-3 px-5 py-4 sm:px-6 sm:py-5">
            <Avatar className="h-8 w-8" aria-label={member.name}>
              {member.avatar && <AvatarImage src={member.avatar} alt={member.name} />}
              <AvatarFallback name={member.name} seed={member.username} />
            </Avatar>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              disabled={uploading}
              placeholder={t('composer.prompt')}
              rows={1}
              aria-label={t('composer.prompt')}
              className="flex-1 min-w-0 bg-transparent text-base text-[var(--sea-ink)] placeholder-[var(--sea-ink-soft)] no-underline outline-none resize-none focus:ring-0 leading-6"
            />
          </div>
  
          <input
            ref={photoInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            aria-label={t('composer.choosePhotos')}
            onChange={(event) => {
              addFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <input
            ref={videoInput}
            type="file"
            accept="video/*"
            className="hidden"
            aria-label={t('composer.chooseVideo')}
            onChange={(event) => {
              addFiles(event.target.files)
              event.target.value = ''
            }}
          />
  
          {previews.length > 0 && (
            <ul className="m-0 flex flex-wrap gap-2 px-5 pb-3 sm:px-6" aria-label={t('composer.attachedMedia')}>
              {previews.map((preview, index) => (
                <li key={`${preview.name}-${index}`} className="relative h-16 w-16 overflow-hidden rounded-lg border border-[var(--line)]">
                  <img src={preview.url} alt={preview.name} className="h-full w-full object-cover" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => removeFile(index)}
                    disabled={busy || uploading}
                    aria-label={t('composer.removeFile', { name: preview.name })}
                    className="absolute right-0 top-0 rounded-bl bg-[var(--sea-ink)] p-0.5 text-white"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
  
          {error && (
            <Alert variant="destructive" className="m-0 px-5 pb-3 sm:px-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {uploadProgress && <UploadProgress label={uploadProgress.label} percentage={uploadProgress.percentage} />}
  
          <div className="border-t border-[var(--line)] px-5 py-3 sm:px-6 flex flex-col gap-3">
            <ToggleGroup
              value={[visibility]}
              onValueChange={(value) => {
                const next = Array.isArray(value) ? value[0] : value
                if (next === 'PUBLIC' || next === 'PRIVATE') setVisibility(next)
              }}
              disabled={busy || uploading}
              aria-label={t('composer.visibility')}
              className="flex items-center gap-2"
            >
              <ToggleGroupItem value="PUBLIC" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">{t('composer.public')}</ToggleGroupItem>
              <ToggleGroupItem value="PRIVATE" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">{t('composer.private')}</ToggleGroupItem>
            </ToggleGroup>

            <div className="flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 sm:gap-2">
              {CHIPS.map((chip) => {
                const Icon = chip.icon
                return (
                  <Button
                    key={chip.label}
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy || uploading || !chip.kind}
                    onClick={
                      chip.kind === 'PHOTO'
                        ? () => photoInput.current?.click()
                        : chip.kind === 'VIDEO'
                          ? () => videoInput.current?.click()
                          : undefined
                    }
                    className="gap-1.5 rounded-full text-sm font-semibold text-[var(--sea-ink-soft)] transition hover:bg-muted disabled:opacity-60"
                    style={{ color: chip.color }}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {t(chip.label as 'composer.photo')}
                  </Button>
                )
              })}
            </div>

            <Button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={busy || uploading || (!body.trim() && files.length === 0)}
              className="rounded-full border border-[var(--brand)] bg-[var(--brand)] px-5 py-2 text-sm font-bold !text-white no-underline transition hover:bg-[var(--brand-dark)] shadow-lg shadow-[var(--brand)]/30 disabled:opacity-50 disabled:shadow-none"
            >
              {busy ? busyLabel : t('composer.post')}
            </Button>
            </div>
          </div>
        </div>
        {busy && <BusyOverlay label={busyLabel} />}
      </section>
    </>
  )
}
