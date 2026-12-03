import { useState } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import Composer, { type ComposerMedia } from './Composer'
import { useI18n } from '../i18n'
import type { PostVisibility } from '@/generated/types'

interface ComposerPostProps {
  member: { name: string; username: string; avatar?: string; initials?: string }
  /** Called with media info only when the composer has uploaded attachments. */
  onSubmit?: (body: string, media?: ComposerMedia, visibility?: PostVisibility) => Promise<boolean> | boolean
}

/**
 * Home feed "post" card: a button that opens the composer in a modal.
 * The card itself carries no Post button — publishing happens inside the dialog.
 */
export default function ComposerPost({ member, onSubmit }: ComposerPostProps) {
  const [open, setOpen] = useState(false)
  const { t } = useI18n()

  async function handleSubmit(body: string, media?: ComposerMedia, visibility?: PostVisibility) {
    const published = onSubmit
      ? (media ? await onSubmit(body, media, visibility) : await onSubmit(body, undefined, visibility))
      : false
    if (published) setOpen(false)
    return published
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="island-shell rise-in flex w-full items-center gap-3 rounded-xl border border-[var(--line)] bg-white px-5 py-4 text-left shadow-sm transition hover:bg-[var(--brand-light)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] sm:px-6 sm:py-5"
      >
        <Avatar className="h-8 w-8" aria-label={member.name}>
          {member.avatar && <AvatarImage src={member.avatar} alt={member.name} />}
          <AvatarFallback name={member.name} />
        </Avatar>
        <span className="flex-1 truncate text-base text-[var(--sea-ink-soft)]">
          {t('composer.prompt')}
        </span>
      </button>

      <Dialog.Root open={open} onOpenChange={(next) => setOpen(next)}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-[color-mix(in_oklab,var(--sea-ink)70%,transparent)] backdrop-blur-sm" />
          <Dialog.Popup className="island-shell fixed left-1/2 top-1/2 z-50 w-[min(92vw,36rem)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3">
              <Dialog.Title className="m-0 text-sm font-bold text-[var(--sea-ink)]">
                {t('composerPost.createTitle')}
              </Dialog.Title>
              <Dialog.Close
                aria-label={t('composer.close')}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--sea-ink-soft)] transition hover:bg-[var(--brand-light)] hover:text-[var(--sea-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Dialog.Close>
            </div>
            <Composer bare member={member} onSubmit={onSubmit ? handleSubmit : undefined} />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
