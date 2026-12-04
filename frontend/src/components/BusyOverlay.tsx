import { Spinner } from './ui/spinner'

/**
 * Thin app wrapper: a shadcn Spinner on a themed surface. Render it as a child
 * of the busy region's `relative` root, outside the `inert` content subtree.
 * The visually hidden live status lives in a permanently mounted sibling.
 */
export function BusyOverlay({ label }: { label: string }) {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[var(--surface-strong)] backdrop-blur-[2px]"
    >
      <Spinner className="size-6" />
      <span className="text-sm font-semibold text-[var(--sea-ink)]">{label}</span>
    </div>
  )
}
