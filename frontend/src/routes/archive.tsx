import { useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { createFileRoute, useSearch } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription } from '@/components/ui/empty'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import StoryViewer from '../components/StoryViewer'
import { MyStoryArchiveDocument } from '../generated/graphql'
import type { MyStoryArchiveQuery } from '../generated/graphql'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { useI18n } from '../i18n'
import { localTimezone } from '../lib/timezone'
import AppShell from '../components/AppShell'

type ArchiveData = MyStoryArchiveQuery['myStoryArchive']
type ArchiveDay = ArchiveData['days'][number]
type ArchiveInsights = ArchiveData['insights']
type ArchiveStory = ArchiveDay['stories'][number]['story']

export const Route = createFileRoute('/archive')({
  validateSearch: (search: Record<string, unknown>): { month?: string } => ({
    month: typeof search.month === 'string' && /^\d{4}-\d{2}$/.test(search.month) ? search.month : undefined,
  }),
  component: Archive,
})

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7)
}

export function monthCells(month: string): (string | null)[] {
  const [year, monthIndex] = month.split('-').map(Number)
  const leading = new Date(Date.UTC(year, monthIndex - 1, 1)).getUTCDay()
  const days = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate()
  return [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: days }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`),
  ]
}

function monthLabel(month: string, locale: string): string {
  const [year, monthIndex] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthIndex - 1, 1))
    .toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function fullDate(date: string, locale: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' })
}

function shiftMonth(month: string, delta: number): string {
  const [year, monthIndex] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthIndex - 1 + delta, 1)).toISOString().slice(0, 7)
}

function Insights({ insights }: { insights: ArchiveInsights }) {
  const { t } = useI18n()
  return (
    <span className="flex flex-wrap gap-3 text-xs text-[var(--sea-ink-soft)]">
      <span>{t('archive.views')} {insights.views}</span>
      <span>{t('archive.replies')} {insights.replies}</span>
      <span>{t('archive.shares')} {insights.shares}</span>
      <span>{t('archive.exits')} {insights.exits}</span>
    </span>
  )
}

/** The author's private archive: month calendar, day sheet and read-only replay. */
export function Archive() {
  useSessionGuard()
  const { t, language } = useI18n()
  const search = useSearch({ from: '/archive' })
  const [month, setMonth] = useState(search.month ?? currentMonth())
  const timezone = localTimezone()
  const { data, loading } = useQuery(MyStoryArchiveDocument, { variables: { month, timezone } })
  const archive = data?.myStoryArchive
  const [selectedDay, setSelectedDay] = useState<ArchiveDay | null>(null)
  const [playback, setPlayback] = useState<{ stories: ArchiveStory[]; index: number } | null>(null)

  const locale = language === 'ja' ? 'ja-JP' : 'en-US'
  const dayByDate = new Map((archive?.days ?? []).map((day) => [day.date, day]))
  const weekdays = Array.from({ length: 7 }, (_, index) =>
    new Date(Date.UTC(2024, 0, 7 + index)).toLocaleDateString(locale, { weekday: 'short', timeZone: 'UTC' }))

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8 pt-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="display-title m-0 text-2xl font-bold text-[var(--sea-ink)]">{t('archive.title')}</h1>
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon" aria-label={t('archive.previous')} onClick={() => setMonth(shiftMonth(month, -1))}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="min-w-36 text-center text-sm font-semibold text-[var(--sea-ink)]">
              {monthLabel(month, locale)}
            </span>
            <Button type="button" variant="ghost" size="icon" aria-label={t('archive.next')} onClick={() => setMonth(shiftMonth(month, 1))}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>

        {archive && (
          <div className="island-shell mb-4 rounded-xl p-4">
            <Insights insights={archive.insights} />
          </div>
        )}

        {loading && !archive && <Skeleton className="island-shell h-72 rounded-xl" />}

        {!loading && archive && archive.days.length === 0 && (
          <Empty>
            <EmptyDescription>{t('archive.empty')}</EmptyDescription>
          </Empty>
        )}

        {archive && archive.days.length > 0 && (
          <div className="island-shell rounded-xl p-4">
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[var(--sea-ink-soft)]">
              {weekdays.map((day) => <span key={day}>{day}</span>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {monthCells(month).map((date, index) => {
                if (!date) return <span key={`blank-${index}`} />
                const day = dayByDate.get(date)
                if (!day) {
                  return (
                    <span key={date} className="flex h-12 items-center justify-center rounded-lg text-sm text-[var(--sea-ink-soft)]">
                      {Number(date.slice(-2))}
                    </span>
                  )
                }
                return (
                  <Button
                    key={date}
                    type="button"
                    variant="outline"
                    aria-label={fullDate(date, locale)}
                    onClick={() => setSelectedDay(day)}
                    className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg border-[var(--brand-light)] bg-[var(--brand-light)]/40 text-sm font-semibold text-[var(--brand-dark)]"
                  >
                    {Number(date.slice(-2))}
                    <span className="size-1.5 rounded-full bg-[var(--brand)]" aria-hidden="true" />
                  </Button>
                )
              })}
            </div>
          </div>
        )}

        <Sheet open={selectedDay !== null} onOpenChange={(open) => { if (!open) setSelectedDay(null) }}>
          <SheetContent side="bottom" className="mx-auto max-h-[75vh] w-full max-w-md overflow-y-auto rounded-t-xl">
            <SheetHeader>
              <SheetTitle>{selectedDay ? fullDate(selectedDay.date, locale) : ''}</SheetTitle>
              <SheetDescription>
                {selectedDay && <Insights insights={selectedDay.insights} />}
              </SheetDescription>
            </SheetHeader>
            <ul className="m-0 flex list-none flex-col gap-2 p-4 pt-0">
              {(selectedDay?.stories ?? []).map((item, index) => (
                <li key={item.story.id}>
                  <Button
                    type="button"
                    variant="outline"
                    aria-label={`Story ${index + 1}`}
                    onClick={() => setPlayback({ stories: selectedDay!.stories.map((entry) => entry.story), index })}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left"
                  >
                    <span className="block size-12 shrink-0 overflow-hidden rounded-md border border-[var(--line)]">
                      {item.story.mediaKind === 'video' ? (
                        <video src={item.story.mediaUrl} muted className="size-full object-cover" />
                      ) : (
                        <img src={item.story.mediaUrl} alt="" className="size-full object-cover" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="truncate text-xs text-[var(--sea-ink-soft)]">{item.story.createdAt}</span>
                      <Insights insights={item.insights} />
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          </SheetContent>
        </Sheet>

        {playback && playback.stories.length > 0 && (
          <StoryViewer
            groups={[{
              member: playback.stories[0].author,
              stories: playback.stories,
              hasUnseen: false,
              isSelf: true,
            }]}
            initialGroup={0}
            initialStoryIndex={playback.index}
            readOnly
            onClose={() => setPlayback(null)}
          />
        )}
      </div>
    </AppShell>
  )
}
