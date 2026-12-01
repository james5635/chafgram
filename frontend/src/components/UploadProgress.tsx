interface UploadProgressProps {
  percentage: number | null
  label: string
}

export default function UploadProgress({ percentage, label }: UploadProgressProps) {
  const value = percentage === null ? undefined : Math.max(0, Math.min(100, percentage))

  return (
    <div className="mx-5 mb-3 flex items-center gap-3 sm:mx-6" aria-live="off">
      <span className="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink-soft)]">{label}</span>
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="h-2 w-28 shrink-0 overflow-hidden rounded-full bg-[var(--line)]"
      >
        <span
          aria-hidden="true"
          className={`block h-full rounded-full bg-[var(--brand)] ${value === undefined ? 'w-1/3 animate-pulse motion-reduce:animate-none' : ''}`}
          style={value === undefined ? undefined : { width: `${value}%` }}
        />
      </span>
      {value !== undefined && <span className="w-10 text-right text-xs tabular-nums text-[var(--sea-ink-soft)]">{value}%</span>}
    </div>
  )
}
