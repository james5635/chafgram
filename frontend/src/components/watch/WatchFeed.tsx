import { useCallback, useEffect, useRef, useState } from 'react'
import { NetworkStatus } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { WatchFeedDocument } from '@/generated/graphql'
import type { WatchFeedQuery } from '@/generated/graphql'
import { useI18n } from '../../i18n'
import WatchSlide from './WatchSlide'

export type WatchPost = WatchFeedQuery['watchFeed']['posts'][number]

const PAGE_SIZE = 10
/** How many slides before the end trigger the next page fetch. */
const PREFETCH_AHEAD = 3
/** Slides within this distance of the active one preload their video bytes. */
const PRELOAD_DISTANCE = 2
const LAST_POST_KEY = 'chafgram:watch:lastPostId'
const WHEEL_LOCK_MS = 350
const PULL_THRESHOLD_PX = 80

function readLastPostId(): string | null {
  try {
    return window.sessionStorage.getItem(LAST_POST_KEY)
  } catch {
    return null
  }
}

function writeLastPostId(postId: string) {
  try {
    window.sessionStorage.setItem(LAST_POST_KEY, postId)
  } catch {
    // storage can be unavailable (private mode) — position restore is best-effort
  }
}

export interface WatchFeedProps {
  /** Deep link target: scroll the feed to this post, fetching pages until found. */
  initialPostId?: string
  /** Exit the theater (back button / Esc). Provided by the route. */
  onExit: () => void
}

/**
 * Vertical snap-scroll short-video feed backed by the `watchFeed` GraphQL query
 * (backend already filters to ready videos with duration_ms <= 60000).
 *
 * Navigation: native touch swipe (snap scroll + onScroll), mouse wheel, and
 * ↑/↓/PageUp/PageDown/Home/End keys. Space toggles play/pause of the active
 * video. Position is persisted to sessionStorage and restored on mount.
 */
export default function WatchFeed({ initialPostId, onExit }: WatchFeedProps) {
  const { t, te } = useI18n()
  const { data, loading, error, networkStatus, fetchMore, refetch } = useQuery(WatchFeedDocument, {
    variables: { first: PAGE_SIZE, cursor: null },
    notifyOnNetworkStatusChange: true,
  })
  const posts = data?.watchFeed?.posts ?? []
  const nextCursor = data?.watchFeed?.nextCursor ?? null
  const loadingMore = networkStatus === NetworkStatus.fetchMore

  const [index, setIndex] = useState(0)
  const [muted, setMuted] = useState(true)
  const [notAvailable, setNotAvailable] = useState(false)
  const [pullPx, setPullPx] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const theaterRef = useRef<HTMLDivElement>(null)
  const indexRef = useRef(0)
  const togglePlayRef = useRef<(() => void) | null>(null)
  const wheelLockRef = useRef(false)
  const pullStartRef = useRef<number | null>(null)
  const pendingPostIdRef = useRef<string | null>(initialPostId ?? readLastPostId())
  // "Not available" is a deep-link-only state: a stale sessionStorage position on
  // plain /watch must never hide the feed itself.
  const deepLinkRef = useRef(Boolean(initialPostId))

  indexRef.current = index

  const goTo = useCallback((next: number) => {
    const posts = dataRef.current
    const max = Math.max(posts.length - 1, 0)
    const clamped = Math.min(Math.max(next, 0), max)
    indexRef.current = clamped
    setIndex(clamped)
    const container = containerRef.current
    if (container && container.clientHeight > 0) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      container.scrollTo({ top: clamped * container.clientHeight, behavior: reduce ? 'auto' : 'smooth' })
    }
    if (posts[clamped]) writeLastPostId(posts[clamped].id)
  }, [])

  // Keep a live view of posts for goTo's clamp without re-creating it.
  const dataRef = useRef(posts)
  dataRef.current = posts

  // One pagination effect serves both infinite scroll (active slide nears the
  // end of the loaded list) and deep links / position restore (pending post not
  // yet loaded — fetch until it appears or the feed is exhausted). The cursor
  // ref guarantees a single in-flight fetch per cursor.
  const fetchingCursorRef = useRef<string | null>(null)
  useEffect(() => {
    if (loading || loadingMore) return
    const pending = pendingPostIdRef.current
    if (pending && !notAvailable) {
      const found = posts.findIndex((post) => post.id === pending)
      if (found >= 0) {
        pendingPostIdRef.current = null
        indexRef.current = found
        setIndex(found)
        const container = containerRef.current
        if (container && container.clientHeight > 0) {
          container.scrollTo({ top: found * container.clientHeight, behavior: 'auto' })
        }
        writeLastPostId(pending)
        return
      }
      if (!nextCursor) {
        // Feed exhausted without finding the pending post.
        pendingPostIdRef.current = null
        if (deepLinkRef.current) setNotAvailable(true)
        return
      }
    }
    if (!nextCursor) return
    const nearEnd = index >= posts.length - PREFETCH_AHEAD
    if (!pending && !nearEnd) return
    if (fetchingCursorRef.current === nextCursor) return
    fetchingCursorRef.current = nextCursor
    void fetchMore({
      variables: { first: PAGE_SIZE, cursor: nextCursor },
      updateQuery: (previous, { fetchMoreResult }) => {
        const next = fetchMoreResult?.watchFeed
        if (!next) return previous
        const seen = new Set(previous.watchFeed.posts.map((post) => post.id))
        return {
          watchFeed: {
            ...next,
            posts: [...previous.watchFeed.posts, ...next.posts.filter((post) => !seen.has(post.id))],
          },
        }
      },
    }).finally(() => {
      if (fetchingCursorRef.current === nextCursor) fetchingCursorRef.current = null
    })
  }, [posts, nextCursor, loading, loadingMore, index, notAvailable, fetchMore])

  // Native swipe: the snap container settles on a slide — derive the index
  // from the scroll position (guarded for jsdom, where clientHeight is 0).
  const handleScroll = useCallback(() => {
    const container = containerRef.current
    if (!container || container.clientHeight <= 0) return
    const computed = Math.min(
      Math.max(Math.round(container.scrollTop / container.clientHeight), 0),
      Math.max(posts.length - 1, 0),
    )
    if (computed !== indexRef.current) {
      indexRef.current = computed
      setIndex(computed)
      if (posts[computed]) writeLastPostId(posts[computed].id)
    }
  }, [posts])

  // Mouse wheel navigation (non-passive so the page does not double-scroll).
  // Attached to the always-mounted theater root — the scroll container itself
  // only exists once posts have loaded, so keying the effect off it would skip
  // attaching the listener entirely.
  useEffect(() => {
    const container = theaterRef.current
    if (!container) return
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 8) return
      event.preventDefault()
      if (wheelLockRef.current) return
      wheelLockRef.current = true
      window.setTimeout(() => { wheelLockRef.current = false }, WHEEL_LOCK_MS)
      goTo(indexRef.current + (event.deltaY > 0 ? 1 : -1))
    }
    container.addEventListener('wheel', onWheel, { passive: false })
    return () => container.removeEventListener('wheel', onWheel)
  }, [goTo])

  // Keyboard navigation + Space play/pause.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      switch (event.key) {
        case 'ArrowDown':
        case 'PageDown':
          event.preventDefault()
          goTo(indexRef.current + 1)
          break
        case 'ArrowUp':
        case 'PageUp':
          event.preventDefault()
          goTo(indexRef.current - 1)
          break
        case 'Home':
          event.preventDefault()
          goTo(0)
          break
        case 'End':
          event.preventDefault()
          goTo(Number.MAX_SAFE_INTEGER)
          break
        case ' ':
          if (target && target.tagName === 'BUTTON') return // let buttons keep Space
          event.preventDefault()
          togglePlayRef.current?.()
          break
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [goTo])

  // Pull-to-refresh (touch): drag down at the very top reloads from the latest.
  useEffect(() => {
    const container = theaterRef.current
    if (!container) return
    const scrollTop = () => containerRef.current?.scrollTop ?? 0
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (touch && scrollTop() <= 0) pullStartRef.current = touch.clientY
    }
    const onTouchMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (pullStartRef.current === null || !touch) return
      const distance = touch.clientY - pullStartRef.current
      if (distance > 0 && scrollTop() <= 0) {
        event.preventDefault()
        setPullPx(distance)
      }
    }
    const onTouchEnd = () => {
      if (pullStartRef.current !== null && pullPx > PULL_THRESHOLD_PX) {
        void refetch()
      }
      pullStartRef.current = null
      setPullPx(0)
    }
    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove', onTouchMove, { passive: false })
    container.addEventListener('touchend', onTouchEnd)
    return () => {
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove', onTouchMove)
      container.removeEventListener('touchend', onTouchEnd)
    }
  }, [pullPx, refetch])

  const registerTogglePlay = useCallback((fn: (() => void) | null) => {
    togglePlayRef.current = fn
  }, [])

  const activePost = posts[index]
  const announcement = activePost
    ? t('watch.announce', { n: index + 1, m: posts.length, author: activePost.author.displayName })
    : ''

  return (
    <div
      ref={theaterRef}
      className="watch-theater relative h-[calc(100dvh-1.5rem)] w-full overflow-hidden bg-[var(--bg-base)] text-[var(--sea-ink)]"
      data-testid="watch-feed"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('watch.back')}
        onClick={onExit}
        className="absolute left-3 top-3 z-50 rounded-full bg-[var(--surface)] text-[var(--sea-ink)] hover:bg-[var(--surface-strong)] sm:left-5 sm:top-5"
      >
        <ArrowLeft aria-hidden="true" />
      </Button>

      {pullPx > 0 && (
        <div className="absolute inset-x-0 top-0 z-40 flex justify-center pt-3 text-[var(--sea-ink-soft)]" aria-hidden="true">
          <span style={{ transform: `translateY(${Math.min(pullPx, 120)}px)` }}>{t('watch.loading')}</span>
        </div>
      )}

      {loading && !data && (
        <div className="flex h-full items-center justify-center" aria-busy="true" aria-label={t('watch.loading')}>
          <div className="flex h-full w-full max-w-[min(100vw,56.25dvh)] flex-col gap-3 p-6 sm:max-w-[420px]">
            <Skeleton className="h-10 w-40 rounded-full" />
            <Skeleton className="w-full flex-1 rounded-2xl" />
            <Skeleton className="h-6 w-2/3 rounded-full" />
          </div>
        </div>
      )}

      {error && !data && (
        <div className="flex h-full items-center justify-center p-6">
          <Alert className="max-w-md border-[var(--line)] bg-[var(--surface)] text-[var(--sea-ink)]">
            <AlertTitle>{t('watch.couldNotLoad')}</AlertTitle>
            <AlertDescription className="flex flex-col gap-3">
              <span>{te(error)}</span>
              <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => void refetch()}>
                {t('watch.retry')}
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      )}

      {!loading && !error && posts.length === 0 && (
        <div className="flex h-full items-center justify-center p-6">
          <Empty className="max-w-md text-center">
            <EmptyHeader>
              <EmptyTitle className="mb-2 text-xl font-bold text-[var(--sea-ink)]">{t('watch.emptyTitle')}</EmptyTitle>
              <EmptyDescription className="text-sm text-[var(--sea-ink-soft)]">{t('watch.emptyHint')}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      )}

      {notAvailable && initialPostId && (
        <div className="flex h-full items-center justify-center p-6">
          <Empty className="max-w-md text-center">
            <EmptyHeader>
              <EmptyTitle className="mb-2 text-xl font-bold text-[var(--sea-ink)]">{t('watch.notAvailable')}</EmptyTitle>
              <EmptyDescription className="text-sm text-[var(--sea-ink-soft)]">
                <a href="/watch" className="text-[var(--lagoon)] underline">{t('watch.openWatch')}</a>
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      )}

      {posts.length > 0 && !notAvailable && (
        <div
          ref={containerRef}
          className="h-full w-full snap-y snap-mandatory overflow-y-auto scroll-smooth motion-reduce:scroll-auto"
          onScroll={handleScroll}
          role="region"
          aria-label={t('watch.heading')}
        >
          {posts.map((post, slideIndex) => (
            <WatchSlide
              key={post.id}
              post={post}
              active={slideIndex === index}
              muted={muted}
              onToggleMute={() => setMuted((current) => !current)}
              preload={Math.abs(slideIndex - index) <= PRELOAD_DISTANCE ? 'auto' : 'none'}
              registerTogglePlay={slideIndex === index ? registerTogglePlay : undefined}
            />
          ))}
          {nextCursor && (
            <div className="flex h-24 snap-start items-center justify-center" aria-busy={loadingMore}>
              <Skeleton className="h-8 w-8 rounded-full" />
            </div>
          )}
          {!nextCursor && (
            <div className="flex h-24 snap-start items-center justify-center text-sm text-[var(--sea-ink-soft)]">
              {t('watch.endOfFeed')}
            </div>
          )}
        </div>
      )}

      {/* Permanently mounted live region announces slide changes to screen readers;
          kept outside the scroll container so snap scrolling cannot defer it. */}
      <p className="sr-only" role="status" aria-live="polite">{announcement}</p>
    </div>
  )
}
