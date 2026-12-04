import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from './ui/dialog'
import { useI18n } from '../i18n'

export interface LightboxImage {
  url: string
  alt: string
}

interface ImageLightboxProps {
  images: LightboxImage[]
  initialIndex: number
  open: boolean
  onClose: () => void
  onImageError?: (lightboxIndex: number) => void
}

/** Full-size image preview composed from the shadcn Dialog primitive. */
export default function ImageLightbox({ images, initialIndex, open, onClose, onImageError }: ImageLightboxProps) {
  const { t } = useI18n()
  const [index, setIndex] = useState(initialIndex)

  useEffect(() => {
    if (open) setIndex(initialIndex)
  }, [open, initialIndex])

  useEffect(() => {
    if (!open) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') {
        setIndex((current) => Math.min(current + 1, images.length - 1))
      } else if (event.key === 'ArrowLeft') {
        setIndex((current) => Math.max(current - 1, 0))
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open, images.length])

  const current = images[index]
  if (!current) return null

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent
        closeLabel={t('lightbox.close')}
        className="flex max-h-[90vh] w-[min(92vw,72rem)] max-w-none flex-col gap-3 border-[var(--line)] bg-[var(--surface-strong)] p-4 shadow-xl"
      >
        <DialogTitle className="m-0 text-sm font-semibold text-[var(--sea-ink)]">
          {t('lightbox.title')}
        </DialogTitle>

        <div className="flex min-h-0 flex-1 items-center justify-center">
          <img
            src={current.url}
            alt={current.alt}
            className="max-h-[70vh] max-w-full rounded-lg object-contain"
            onError={() => onImageError?.(index)}
          />
        </div>

        <div className="flex items-center justify-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('lightbox.previous')}
            disabled={index === 0}
            onClick={() => setIndex((value) => Math.max(value - 1, 0))}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </Button>
          <span aria-live="polite" className="text-sm font-semibold text-[var(--sea-ink)]">
            {index + 1} / {images.length}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('lightbox.next')}
            disabled={index === images.length - 1}
            onClick={() => setIndex((value) => Math.min(value + 1, images.length - 1))}
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
