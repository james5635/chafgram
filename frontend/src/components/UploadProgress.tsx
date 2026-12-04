import { Progress } from './ui/progress'

interface UploadProgressProps {
  percentage: number | null
  label: string
}

export default function UploadProgress({ percentage, label }: UploadProgressProps) {
  const value = percentage === null ? null : Math.max(0, Math.min(100, percentage))

  return (
    <div className="mx-5 mb-3 flex items-center gap-3 sm:mx-6" aria-live="off">
      <span className="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink-soft)]">{label}</span>
      <Progress value={value} aria-label={label} className="w-28 shrink-0" />
      {value !== null && (
        <span className="w-10 text-right text-xs tabular-nums text-[var(--sea-ink-soft)]">{value}%</span>
      )}
    </div>
  )
}
