import { useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { useI18n } from '../i18n'
import type { TranslationKey } from '../i18n'
import { FileReportDocument } from '../generated/graphql'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Textarea } from './ui/textarea'
import { toast } from './ui/toast'

const REPORT_REASONS = ['SPAM', 'HARASSMENT', 'NSFW', 'VIOLENCE', 'IMPERSONATION', 'OTHER'] as const
type ReportReason = (typeof REPORT_REASONS)[number]

/** Report a story; the target type is fixed to STORY. */
export default function StoryReportDialog({
  storyId,
  open,
  onOpenChange,
}: {
  storyId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useI18n()
  const [reason, setReason] = useState<ReportReason>('OTHER')
  const [details, setDetails] = useState('')
  const [fileReport, { loading }] = useMutation(FileReportDocument)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (loading) return
    try {
      await fileReport({
        variables: {
          targetType: 'STORY',
          targetId: storyId,
          reason,
          details: details.trim() || null,
        },
      })
      toast.add({ title: t('watch.reported') })
      setDetails('')
      onOpenChange(false)
    } catch {
      toast.add({ title: t('watch.reportFailed') })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('stories.reportTitle')}</DialogTitle>
          <DialogDescription>{t('watch.reportReason')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('watch.reportReason')}>
            {REPORT_REASONS.map((option) => (
              <Button
                key={option}
                type="button"
                variant={reason === option ? 'default' : 'outline'}
                size="sm"
                aria-pressed={reason === option}
                onClick={() => setReason(option)}
              >
                {t(`watch.reason.${option}` as TranslationKey)}
              </Button>
            ))}
          </div>

          <Textarea
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder={t('watch.reportDetails')}
            aria-label={t('watch.reportDetails')}
            rows={3}
          />

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('post.cancel')}
            </Button>
            <Button type="submit" disabled={loading}>
              {t('watch.reportSubmit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
