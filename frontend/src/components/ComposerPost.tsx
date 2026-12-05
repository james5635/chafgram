import { useState } from 'react'
import { X } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from './ui/dialog'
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
      <Button
        type="button"
        variant="ghost"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="island-shell rise-in flex w-full items-center gap-3 rounded-xl bg-white px-5 py-4 text-left font-normal sm:px-6 sm:py-5"
      >
        <Avatar className="h-8 w-8" aria-label={member.name}>
          {member.avatar && <AvatarImage src={member.avatar} alt={member.name} />}
          <AvatarFallback name={member.name} seed={member.username} />
        </Avatar>
        <span className="flex-1 truncate text-base text-[var(--sea-ink-soft)]">
          {t('composer.prompt')}
        </span>
      </Button>

      <Dialog open={open} onOpenChange={(next) => setOpen(next)}>
        <DialogContent
          showCloseButton={false}
          className="island-shell w-[min(92vw,36rem)] max-w-none overflow-hidden rounded-xl border-[var(--line)] bg-[var(--surface-strong)] p-0 sm:max-w-[36rem]"
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3">
            <DialogTitle className="m-0 text-sm font-bold text-[var(--sea-ink)]">
              {t('composerPost.createTitle')}
            </DialogTitle>
            <DialogClose
              aria-label={t('composer.close')}
              render={<Button variant="ghost" size="icon" />}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <Composer bare member={member} onSubmit={onSubmit ? handleSubmit : undefined} />
        </DialogContent>
      </Dialog>
    </>
  )
}
