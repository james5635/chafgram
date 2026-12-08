import { useEffect, useRef, useState } from 'react'
import { useApolloClient, useQuery } from '@apollo/client/react'
import { MoreHorizontal } from 'lucide-react'
import { useI18n } from '../i18n'
import { HighlightPlaybackDocument, HighlightsDocument } from '../generated/graphql'
import type { HighlightPlaybackQuery, HighlightsQuery } from '../generated/graphql'
import { Button } from './ui/button'
import StoryViewer from './StoryViewer'
import EditHighlightDialog from './EditHighlightDialog'
import { toast } from './ui/toast'

type HighlightItem = HighlightsQuery['highlights'][number]
type Playback = HighlightPlaybackQuery['highlight']

const HOLD_MS = 500

/** Profile highlight rings; tapping replays the highlight without expiry. */
export default function HighlightsRow({
  username,
  isSelf,
}: {
  username: string
  isSelf: boolean
}) {
  const { t } = useI18n()
  const client = useApolloClient()
  const { data } = useQuery(HighlightsDocument, { variables: { username } })
  const [playback, setPlayback] = useState<Playback | null>(null)
  const [editing, setEditing] = useState<HighlightItem | null>(null)
  const holdTimer = useRef<number | null>(null)
  const held = useRef(false)
  const highlights = data?.highlights ?? []

  useEffect(() => () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
  }, [])

  if (highlights.length === 0) return null

  async function play(id: string) {
    try {
      const result = await client.query({
        query: HighlightPlaybackDocument,
        variables: { id },
        fetchPolicy: 'network-only',
      })
      if (result.data) setPlayback(result.data.highlight)
    } catch {
      toast.add({ title: t('highlights.playFailed') })
    }
  }

  function holdStart(highlight: HighlightItem) {
    if (!isSelf) return
    holdTimer.current = window.setTimeout(() => {
      held.current = true
      setEditing(highlight)
    }, HOLD_MS)
  }

  function holdEnd() {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
  }

  function ringClick(highlight: HighlightItem) {
    if (held.current) {
      held.current = false
      return
    }
    void play(highlight.id)
  }

  return (
    <>
      <section aria-label={t('profile.highlights')} className="mt-6">
        <ul className="m-0 flex list-none gap-4 overflow-x-auto p-0 pb-1">
          {highlights.map((highlight) => (
            <li key={highlight.id} className="relative flex w-16 shrink-0 flex-col items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                aria-label={highlight.title}
                onClick={() => ringClick(highlight)}
                onPointerDown={() => holdStart(highlight)}
                onPointerUp={holdEnd}
                onPointerLeave={holdEnd}
                className="h-auto rounded-full bg-[linear-gradient(135deg,var(--brand),var(--lagoon))] p-0.5 hover:bg-[linear-gradient(135deg,var(--brand),var(--lagoon))]"
              >
                <span className="block size-14 overflow-hidden rounded-full border-2 border-[var(--surface)] bg-[var(--line)]">
                  {highlight.coverUrl && highlight.coverKind === 'video' && (
                    <video src={highlight.coverUrl} muted playsInline className="size-full object-cover" />
                  )}
                  {highlight.coverUrl && highlight.coverKind !== 'video' && (
                    <img src={highlight.coverUrl} alt="" className="size-full object-cover" />
                  )}
                </span>
              </Button>
              {isSelf && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('highlights.edit', { title: highlight.title })}
                  onClick={() => setEditing(highlight)}
                  className="absolute right-0 top-9 rounded-full bg-[var(--surface)] text-[var(--sea-ink)]"
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              )}
              <span className="w-full truncate text-center text-xs text-[var(--sea-ink-soft)]">
                {highlight.title}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {editing && (
        <EditHighlightDialog
          highlight={editing}
          username={username}
          open
          onOpenChange={(open) => { if (!open) setEditing(null) }}
        />
      )}

      {playback && (
        <StoryViewer
          groups={[{ member: playback.owner, stories: playback.stories, hasUnseen: false, isSelf: false }]}
          initialGroup={0}
          readOnly
          onClose={() => setPlayback(null)}
        />
      )}
    </>
  )
}
