import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation } from '@apollo/client/react'
import { Heart, Pause, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import {
  FileReportDocument,
  ReactToPostDocument,
  SavePostDocument,
  UnreactToPostDocument,
  UnsavePostDocument,
} from '@/generated/graphql'
import type { ReactionType } from '@/generated/types'
import type { ReactToPostMutation } from '@/generated/graphql'
import { refreshMediaUrl } from '@/lib/media-server'
import { useI18n } from '../../i18n'
import type { TranslationKey } from '../../i18n'
import { formatCreatedAt } from '../../lib/post-mappers'
import WatchActions from './WatchActions'
import type { WatchReaction } from './WatchActions'
import WatchCaption from './WatchCaption'
import WatchCommentsSheet from './WatchCommentsSheet'
import type { WatchPost } from './WatchFeed'

const REPORT_REASONS = ['SPAM', 'HARASSMENT', 'NSFW', 'VIOLENCE', 'IMPERSONATION', 'OTHER'] as const
const DOUBLE_TAP_WINDOW_MS = 260
const LONG_PRESS_MS = 500

export interface WatchSlideProps {
  post: WatchPost
  active: boolean
  muted: boolean
  onToggleMute: () => void
  /** 'auto' for slides near the active one, 'none' for far slides. */
  preload: 'auto' | 'none'
  /** Only the active slide registers its play/pause toggle (Space key). */
  registerTogglePlay?: (fn: (() => void) | null) => void
}

/**
 * One full-screen video slide: autoplaying muted looping video with tap
 * (play/pause), double-tap (like + heart burst) and long-press (menu) gestures,
 * plus the caption and the right-side action rail.
 */
export default function WatchSlide({
  post,
  active,
  muted,
  onToggleMute,
  preload,
  registerTogglePlay,
}: WatchSlideProps) {
  const { t, language } = useI18n()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)
  const [flash, setFlash] = useState<'play' | 'pause' | null>(null)
  const [heartKey, setHeartKey] = useState(0)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState<(typeof REPORT_REASONS)[number]>('OTHER')
  const [reportDetails, setReportDetails] = useState('')
  const [reaction, setReaction] = useState<WatchReaction>({ count: post.reactionCount, myReaction: post.myReaction })
  const [saved, setSaved] = useState(post.isSaved)
  const [videoUrl, setVideoUrl] = useState(post.mediaUrls[0] ?? '')
  const refreshedOnce = useRef(false)
  const clickCount = useRef(0)
  const clickTimer = useRef<number | null>(null)
  const longPressTimer = useRef<number | null>(null)
  const flashTimer = useRef<number | null>(null)

  const postRef = { __typename: 'Post' as const, id: post.id }

  useEffect(() => {
    setReaction({ count: post.reactionCount, myReaction: post.myReaction })
  }, [post.reactionCount, post.myReaction])
  useEffect(() => setSaved(post.isSaved), [post.isSaved])
  useEffect(() => {
    refreshedOnce.current = false
    setVideoUrl(post.mediaUrls[0] ?? '')
  }, [post.id, post.mediaUrls])

  const [reactToPost] = useMutation(ReactToPostDocument, {
    optimisticResponse: {
      reactToPost: {
        __typename: 'ReactionSummary',
        count: reaction.count + (reaction.myReaction ? 0 : 1),
        myReaction: 'LIKE',
      },
    } as ReactToPostMutation,
    update(cache, { data }) {
      const result = data?.reactToPost
      if (!result) return
      cache.modify({
        id: cache.identify(postRef),
        fields: {
          reactionCount() { return result.count },
          myReaction() { return result.myReaction },
        },
      })
    },
  })
  const [unreactToPost] = useMutation(UnreactToPostDocument, {
    optimisticResponse: { unreactToPost: true },
    update(cache) {
      cache.modify({
        id: cache.identify(postRef),
        fields: {
          reactionCount(count: number) { return Math.max(0, count - 1) },
          myReaction() { return null },
        },
      })
    },
  })
  const [savePost] = useMutation(SavePostDocument, {
    optimisticResponse: { savePost: true },
    update(cache) {
      cache.modify({
        id: cache.identify(postRef),
        fields: { isSaved() { return true } },
      })
    },
  })
  const [unsavePost] = useMutation(UnsavePostDocument, {
    optimisticResponse: { unsavePost: true },
    update(cache) {
      cache.modify({
        id: cache.identify(postRef),
        fields: { isSaved() { return false } },
      })
    },
  })
  const [fileReport] = useMutation(FileReportDocument)

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    // video.paused is the source of truth once the element exists
    const willPlay = video ? video.paused : !paused
    if (video) {
      if (willPlay) void Promise.resolve(video.play()).catch(() => {})
      else video.pause()
    }
    setPaused(!willPlay)
    setFlash(willPlay ? 'play' : 'pause')
  }, [paused])

  // Register the Space-key play/pause toggle for the active slide only.
  useEffect(() => {
    if (!registerTogglePlay) return
    if (active) registerTogglePlay(() => togglePlay())
    return () => registerTogglePlay(null)
  }, [active, registerTogglePlay, togglePlay])

  // Autoplay the active slide, pause the rest; apply mute state.
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = muted
    if (active && !paused) void Promise.resolve(video.play()).catch(() => {})
    else video.pause()
  }, [active, paused, muted])

  useEffect(() => {
    if (!flash) return
    if (flashTimer.current) window.clearTimeout(flashTimer.current)
    flashTimer.current = window.setTimeout(() => setFlash(null), 600)
    return () => {
      if (flashTimer.current) window.clearTimeout(flashTimer.current)
    }
  }, [flash])

  function handleTap() {
    clickCount.current += 1
    if (clickCount.current === 1) {
      if (clickTimer.current) window.clearTimeout(clickTimer.current)
      clickTimer.current = window.setTimeout(() => {
        clickCount.current = 0
        togglePlay()
      }, DOUBLE_TAP_WINDOW_MS)
      return
    }
    if (clickTimer.current) window.clearTimeout(clickTimer.current)
    clickCount.current = 0
    // double-tap: like (if not already reacted) + heart burst
    setHeartKey((key) => key + 1)
    if (!reaction.myReaction) void like()
  }

  function handleTouchStart() {
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current)
    longPressTimer.current = window.setTimeout(() => setMenuOpen(true), LONG_PRESS_MS)
  }
  function handleTouchEnd() {
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current)
    longPressTimer.current = null
  }

  async function like() {
    const previous = reaction
    setReaction({ count: previous.count + (previous.myReaction ? 0 : 1), myReaction: 'LIKE' })
    try {
      await reactToPost({ variables: { id: post.id, type: 'LIKE' } })
    } catch {
      setReaction(previous)
    }
  }

  async function handleReact(type: ReactionType) {
    const previous = reaction
    if (reaction.myReaction === type) {
      setReaction({ count: Math.max(0, reaction.count - 1), myReaction: null })
      try {
        await unreactToPost({ variables: { id: post.id } })
      } catch {
        setReaction(previous)
      }
      return
    }
    setReaction({ count: reaction.count + (reaction.myReaction ? 0 : 1), myReaction: type })
    try {
      await reactToPost({ variables: { id: post.id, type } })
    } catch {
      setReaction(previous)
    }
  }

  async function handleToggleSave() {
    const next = !saved
    setSaved(next)
    toast.add({ title: t(next ? 'watch.saved' : 'watch.unsaved') })
    try {
      if (next) await savePost({ variables: { id: post.id } })
      else await unsavePost({ variables: { id: post.id } })
    } catch {
      setSaved(!next)
    }
  }

  async function handleShare() {
    const url = `${window.location.origin}/watch/${post.id}`
    try {
      await navigator.clipboard.writeText(url)
      toast.add({ title: t('watch.linkCopied') })
    } catch {
      toast.add({ title: url })
    }
  }

  async function handleReportSubmit() {
    try {
      await fileReport({
        variables: {
          targetType: 'POST',
          targetId: post.id,
          reason: reportReason,
          details: reportDetails.trim() || null,
        },
      })
      toast.add({ title: t('watch.reported') })
      setReportOpen(false)
      setReportDetails('')
    } catch {
      toast.add({ title: t('watch.reportFailed') })
    }
  }

  async function handleVideoError() {
    if (refreshedOnce.current || !post.mediaIds[0]) return
    refreshedOnce.current = true
    try {
      const fresh = await refreshMediaUrl({ data: { mediaId: post.mediaIds[0] } })
      setVideoUrl(fresh.url)
    } catch {
      // keep the original URL; the browser will surface the error state
    }
  }

  return (
    <section
      className="flex h-[100dvh] w-full snap-start items-center justify-center"
      aria-label={`${post.author.displayName}: ${post.body ?? t('watch.heading')}`}
    >
      <div
        className="relative h-full aspect-[9/16] max-w-full overflow-hidden bg-[var(--foam)] sm:rounded-2xl sm:border sm:border-[var(--line)]"
        onClick={handleTap}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchEnd}
      >
        {videoUrl && (
          <video
            ref={(element) => {
              videoRef.current = element
            }}
            src={videoUrl}
            aria-label={t('post.videoAlt', { body: post.body ?? '' })}
            className="h-full w-full object-cover"
            loop
            playsInline
            preload={preload}
            muted={muted}
            onError={() => void handleVideoError()}
          />
        )}

        {/* tap feedback: brief play/pause icon in the center */}
        {flash && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div className="flex size-20 items-center justify-center rounded-full bg-black/50 text-white">
              {flash === 'play' ? <Play className="size-10" /> : <Pause className="size-10" />}
            </div>
          </div>
        )}

        {/* double-tap heart burst */}
        {heartKey > 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <Heart key={heartKey} className="watch-heart-burst size-24 fill-[var(--lagoon)] text-[var(--lagoon)]" />
          </div>
        )}

        {/* bottom gradient + caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/70 to-transparent" aria-hidden="true" />
        <div className="absolute bottom-3 left-3 right-20 z-10 sm:bottom-4 sm:left-4 sm:right-24">
          <Link
            to="/profile/$username"
            params={{ username: post.author.username }}
            className="text-sm font-bold text-white no-underline [text-shadow:0_1px_8px_rgba(0,0,0,0.8)]"
          >
            @{post.author.username}
          </Link>
          {post.body && <div className="mt-1"><WatchCaption body={post.body} /></div>}
          <p className="m-0 mt-1 text-xs text-white/80 [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">
            {formatCreatedAt(post.createdAt, language)}
          </p>
        </div>

        <WatchActions
          post={post}
          muted={muted}
          onToggleMute={onToggleMute}
          reaction={reaction}
          onReact={(type) => void handleReact(type)}
          pickerOpen={pickerOpen}
          onPickerOpenChange={setPickerOpen}
          onOpenComments={() => setCommentsOpen(true)}
          onShare={() => void handleShare()}
          saved={saved}
          onToggleSave={() => void handleToggleSave()}
          menuOpen={menuOpen}
          onMenuOpenChange={setMenuOpen}
          onReport={() => setReportOpen(true)}
        />
      </div>

      <WatchCommentsSheet postId={post.id} open={commentsOpen} onOpenChange={setCommentsOpen} />

      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="watch-theater border-[var(--line)] bg-[var(--bg-base)] text-[var(--sea-ink)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[var(--sea-ink)]">{t('watch.reportTitle')}</DialogTitle>
            <DialogDescription className="text-[var(--sea-ink-soft)]">
              {t('watch.reportReason')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('watch.reportReason')}>
            {REPORT_REASONS.map((reason) => (
              <Button
                key={reason}
                type="button"
                variant={reportReason === reason ? 'default' : 'outline'}
                size="sm"
                aria-pressed={reportReason === reason}
                className={reportReason === reason ? 'bg-[var(--brand)] text-white' : 'border-[var(--line)] text-[var(--sea-ink-soft)]'}
                onClick={() => setReportReason(reason)}
              >
                {t(`watch.reason.${reason}` as TranslationKey)}
              </Button>
            ))}
          </div>
          <Textarea
            value={reportDetails}
            onChange={(event) => setReportDetails(event.target.value)}
            placeholder={t('watch.reportDetails')}
            aria-label={t('watch.reportDetails')}
            rows={3}
            className="border-[var(--line)] bg-[var(--surface)] text-[var(--sea-ink)]"
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setReportOpen(false)} className="text-[var(--sea-ink-soft)]">
              {t('post.cancel')}
            </Button>
            <Button type="button" onClick={() => void handleReportSubmit()} className="bg-[var(--brand)] text-white">
              {t('watch.reportSubmit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
