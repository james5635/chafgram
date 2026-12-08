import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { Link } from '@tanstack/react-router'
import { Eye, MoreHorizontal, Share2, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { MarkStoryViewedDocument, RecordStoryExitDocument } from '../generated/graphql'
import type { StoryTrayQuery } from '../generated/graphql'
import { formatCreatedAt } from '../lib/post-mappers'
import { parseOverlay } from '../lib/story-overlays'
import { useStoryAutoAdvanceMs } from '../hooks/useStoryDurations'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog'
import ShareStorySheet from './ShareStorySheet'
import StoryOverlayLayer from './StoryOverlayLayer'
import StoryReactions from './StoryReactions'
import AddToHighlightDialog from './AddToHighlightDialog'
import StoryReportDialog from './StoryReportDialog'
import StoryViewersSheet from './StoryViewersSheet'
import StoryReplySheet from './StoryReplySheet'

type StoryGroup = StoryTrayQuery['storyTray'][number]

const HOLD_MS = 400

/** Full-screen story player: segments, tap zones, pause, swipe and keyboard. */
export default function StoryViewer({
  groups,
  initialGroup,
  onClose,
  readOnly = false,
  initialStoryIndex = 0,
}: {
  groups: StoryGroup[]
  initialGroup: number
  onClose: () => void
  readOnly?: boolean
  initialStoryIndex?: number
}) {
  const { t, language } = useI18n()
  const autoAdvanceMs = useStoryAutoAdvanceMs()
  // Freeze the sequence at open time: markViewed can refetch and re-sort the tray.
  const [segments] = useState(groups)
  const [groupIndex, setGroupIndex] = useState(initialGroup)
  const [storyIndex, setStoryIndex] = useState(initialStoryIndex)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [userStarted, setUserStarted] = useState(false)
  const [replyOpen, setReplyOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [viewersOpen, setViewersOpen] = useState(false)
  const [highlightOpen, setHighlightOpen] = useState(false)
  const overlayOpen = replyOpen || shareOpen || reportOpen || viewersOpen || highlightOpen
  const [markViewed] = useMutation(MarkStoryViewedDocument)
  const [recordExit] = useMutation(RecordStoryExitDocument)
  // Callback ref: the dialog portal can attach the video after the first effect.
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null)
  // Overlays are positioned against the contained media rect, not the surface.
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const [mediaEl, setMediaEl] = useState<HTMLImageElement | HTMLVideoElement | null>(null)
  const [mediaBox, setMediaBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const setImageMedia = useCallback((el: HTMLImageElement | null) => setMediaEl(el), [])
  const setVideoAndMedia = useCallback((el: HTMLVideoElement | null) => {
    setVideoEl(el)
    setMediaEl(el)
  }, [])

  const reducedMotion = useMemo(
    () => typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )

  const group = segments[groupIndex]
  const story = group?.stories[storyIndex]
  const progressRef = useRef(0)
  progressRef.current = progress
  const marked = useRef<Set<string>>(new Set())
  const holdTimer = useRef<number | null>(null)
  const suppressTimer = useRef<number | null>(null)
  const suppressClick = useRef(false)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)

  const completed = useRef(false)
  const exited = useRef(false)

  const advance = useCallback(() => {
    setProgress(0)
    if (!group) return
    if (storyIndex + 1 < group.stories.length) {
      setStoryIndex(storyIndex + 1)
      return
    }
    if (groupIndex + 1 < segments.length) {
      setGroupIndex(groupIndex + 1)
      setStoryIndex(0)
      return
    }
    completed.current = true
    onClose()
  }, [group, storyIndex, groupIndex, segments.length, onClose])

  // One exit per departure, and only when the viewer left before finishing.
  const close = useCallback(() => {
    if (exited.current) return
    exited.current = true
    if (!readOnly && group && !group.isSelf && !completed.current && story) {
      void recordExit({ variables: { storyId: story.id } }).catch(() => {})
    }
    onClose()
  }, [readOnly, group, story, onClose, recordExit])

  const back = useCallback(() => {
    setProgress(0)
    if (storyIndex > 0) {
      setStoryIndex(storyIndex - 1)
      return
    }
    if (groupIndex > 0) {
      const previous = segments[groupIndex - 1]
      setGroupIndex(groupIndex - 1)
      setStoryIndex(previous.stories.length - 1)
    }
  }, [storyIndex, groupIndex, segments])

  // Record a view once per segment (the author is never recorded server-side).
  useEffect(() => {
    if (readOnly || !story || story.viewed || marked.current.has(story.id)) return
    marked.current.add(story.id)
    void markViewed({ variables: { id: story.id } }).catch(() => {
      // Expired or blocked since the tray loaded — ignore; the viewer stays usable.
    })
  }, [story, markViewed, readOnly])

  // Image timer; videos advance on `ended` instead.
  useEffect(() => {
    if (paused || overlayOpen || reducedMotion || !story || story.mediaKind === 'video') return
    const startedAt = Date.now() - progressRef.current * autoAdvanceMs
    const id = window.setInterval(() => {
      const next = (Date.now() - startedAt) / autoAdvanceMs
      if (next >= 1) {
        window.clearInterval(id)
        advance()
      } else {
        setProgress(next)
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [paused, overlayOpen, reducedMotion, story, advance, autoAdvanceMs])

  // Pause/resume video along with the image timer. Reduced motion keeps every
  // segment paused until the viewer explicitly starts it.
  useEffect(() => {
    if (!videoEl) return
    if (paused || overlayOpen || (reducedMotion && !userStarted)) {
      videoEl.pause()
      return
    }
    try {
      const playing = videoEl.play()
      if (playing && typeof playing.catch === 'function') playing.catch(() => {})
    } catch {
      // jsdom has no media playback; real browsers surface autoplay errors here.
    }
  }, [videoEl, paused, overlayOpen, reducedMotion, userStarted, story?.id, story?.mediaKind])

  // A new segment starts in its reduced-motion resting state.
  useEffect(() => setUserStarted(false), [story?.id])

  // Keep the overlay box glued to the media as it letterboxes or resizes.
  useEffect(() => {
    const surface = surfaceRef.current
    if (!mediaEl || !surface) {
      setMediaBox(null)
      return
    }
    const measure = () => {
      const media = mediaEl.getBoundingClientRect()
      const box = surface.getBoundingClientRect()
      setMediaBox({
        left: media.left - box.left,
        top: media.top - box.top,
        width: media.width,
        height: media.height,
      })
    }
    measure()
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    observer?.observe(mediaEl)
    observer?.observe(surface)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [mediaEl, story?.id])

  const togglePlay = useCallback(() => {
    if (reducedMotion && story?.mediaKind === 'video' && !userStarted) {
      setUserStarted(true)
      setPaused(false)
      return
    }
    setPaused((current) => !current)
  }, [reducedMotion, story?.mediaKind, userStarted])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // A sheet owns the keyboard while it is open (Escape, typing, arrows).
      if (overlayOpen) return
      const target = event.target as HTMLElement | null
      if (target && (target.isContentEditable
          || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (event.key === 'Escape') close()
      else if (event.key === 'ArrowRight') advance()
      else if (event.key === 'ArrowLeft') back()
      else if (event.key === ' ') {
        event.preventDefault()
        togglePlay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [advance, back, close, togglePlay, overlayOpen])

  // Long-press timers must not outlive the viewer.
  useEffect(() => () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    if (suppressTimer.current) window.clearTimeout(suppressTimer.current)
  }, [])

  function holdStart() {
    holdTimer.current = window.setTimeout(() => {
      suppressClick.current = true
      setPaused(true)
    }, HOLD_MS)
  }

  function holdEnd() {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
    if (suppressClick.current) {
      setPaused(false)
      // Drop the click that follows pointerup, then re-arm for the next tap.
      suppressTimer.current = window.setTimeout(() => { suppressClick.current = false }, 0)
    }
  }

  function centerClick() {
    if (suppressClick.current) return
    togglePlay()
  }

  if (!group || !story) return null

  const isPlayShown = paused || (reducedMotion && story.mediaKind === 'video' && !userStarted)
  // Leave the native video controls tappable when reduced motion shows them.
  const tapZoneInset = reducedMotion && story.mediaKind === 'video' ? 'top-0 bottom-12' : 'inset-y-0'

  return (
    <Dialog open onOpenChange={(next) => { if (!next) close() }}>
      <DialogContent
        showCloseButton={false}
        aria-label={t('stories.viewer')}
        className="inset-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 scale-100 gap-0 rounded-none bg-black p-0 text-white ring-0 sm:max-w-none data-open:animate-none data-closed:animate-none"
      >
        <DialogTitle className="sr-only">{t('stories.viewer')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('stories.progress', { current: storyIndex + 1, total: group.stories.length })}
        </DialogDescription>

        <div
          ref={surfaceRef}
          data-testid="story-surface"
          className="relative flex h-full w-full items-center justify-center overflow-hidden"
          onPointerDown={(event) => {
            swipeStart.current = { x: event.clientX, y: event.clientY }
          }}
          onPointerUp={(event) => {
            const start = swipeStart.current
            swipeStart.current = null
            if (!start) return
            const dx = event.clientX - start.x
            const dy = event.clientY - start.y
            if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) {
              if (dy > 0) close()
              else if (!group.isSelf && !readOnly) setReplyOpen(true)
              return
            }
            if (Math.abs(dx) > 60) {
              if (dx > 0) back()
              else advance()
            }
          }}
        >
          {story.mediaKind === 'video' ? (
            <video
              key={story.id}
              ref={setVideoAndMedia}
              src={story.mediaUrl}
              autoPlay={!reducedMotion}
              controls={reducedMotion}
              muted
              playsInline
              onEnded={() => { if (!reducedMotion && !paused) advance() }}
              onTimeUpdate={(event) => {
                const video = event.currentTarget
                if (video.duration) setProgress(video.currentTime / video.duration)
              }}
              className="max-h-full max-w-full"
            />
          ) : (
            <img ref={setImageMedia} src={story.mediaUrl} alt="" className="max-h-full max-w-full object-contain" />
          )}

          <div
            role="progressbar"
            aria-label={t('stories.progress', { current: storyIndex + 1, total: group.stories.length })}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="absolute inset-x-3 top-3 z-20 flex gap-1"
          >
            {group.stories.map((segment, index) => (
              <span key={segment.id} className="h-0.5 flex-1 overflow-hidden rounded bg-white/30">
                <span
                  className="block h-full bg-white"
                  style={{ width: `${index < storyIndex ? 100 : index === storyIndex ? progress * 100 : 0}%` }}
                />
              </span>
            ))}
          </div>

          <div className="absolute inset-x-3 top-6 z-20 flex items-center gap-2 text-white">
            <Link
              to="/profile/$username"
              params={{ username: group.member.username }}
              onClick={onClose}
              aria-label={group.member.displayName}
              className="rounded-full"
            >
              <Avatar className="size-8" aria-hidden="true">
                {group.member.avatarUrl && <AvatarImage src={group.member.avatarUrl} alt="" />}
                <AvatarFallback name={group.member.displayName} seed={group.member.username} />
              </Avatar>
            </Link>
            <span className="text-sm font-semibold">{group.member.displayName}</span>
            <span className="text-xs text-white/70">{formatCreatedAt(story.createdAt, language)}</span>
            <div className="ml-auto flex items-center gap-1">
              {group.isSelf && !readOnly && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setViewersOpen(true)}
                  aria-label={t('stories.viewers')}
                  className="text-white hover:bg-white/10 hover:text-white"
                >
                  <Eye aria-hidden="true" />
                </Button>
              )}
              {!readOnly && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setShareOpen(true)}
                  aria-label={t('stories.share')}
                  className="text-white hover:bg-white/10 hover:text-white"
                >
                  <Share2 aria-hidden="true" />
                </Button>
              )}
              {!readOnly && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('stories.more')}
                        className="text-white hover:bg-white/10 hover:text-white"
                      >
                        <MoreHorizontal aria-hidden="true" />
                      </Button>
                    }
                  />
                  <DropdownMenuContent align="end">
                    {group.isSelf ? (
                      <DropdownMenuItem onClick={() => setHighlightOpen(true)}>
                        {t('stories.addToHighlight')}
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem onClick={() => setReportOpen(true)}>
                        {t('stories.report')}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={close}
                aria-label={t('stories.close')}
                className="text-white hover:bg-white/10 hover:text-white"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          </div>

          {mediaBox && (
            <div
              className="pointer-events-none absolute z-[15]"
              style={{
                left: mediaBox.left,
                top: mediaBox.top,
                width: mediaBox.width,
                height: mediaBox.height,
              }}
            >
              <StoryOverlayLayer
                overlay={parseOverlay(story.overlays)}
                mode="viewer"
                aspect={mediaBox.height > 0 ? mediaBox.width / mediaBox.height : 9 / 16}
              />
            </div>
          )}

          {!group.isSelf && !readOnly && (
            <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center">
              <StoryReactions story={story} />
            </div>
          )}

          <Button
            variant="ghost"
            onClick={back}
            aria-label={t('stories.previous')}
            className={`absolute left-0 z-10 h-auto min-h-0 w-1/3 cursor-pointer rounded-none p-0 hover:bg-transparent ${tapZoneInset}`}
          />
          <Button
            variant="ghost"
            onClick={centerClick}
            onPointerDown={holdStart}
            onPointerUp={holdEnd}
            onPointerLeave={holdEnd}
            aria-label={isPlayShown ? t('stories.play') : t('stories.pause')}
            className={`absolute left-1/3 z-10 h-auto min-h-0 w-1/3 cursor-pointer rounded-none p-0 hover:bg-transparent ${tapZoneInset}`}
          />
          <Button
            variant="ghost"
            onClick={advance}
            aria-label={t('stories.next')}
            className={`absolute right-0 z-10 h-auto min-h-0 w-1/3 cursor-pointer rounded-none p-0 hover:bg-transparent ${tapZoneInset}`}
          />
        </div>

        <StoryReplySheet story={story} open={replyOpen} onOpenChange={setReplyOpen} />
        <ShareStorySheet storyId={String(story.id)} open={shareOpen} onOpenChange={setShareOpen} />
        <StoryReportDialog storyId={String(story.id)} open={reportOpen} onOpenChange={setReportOpen} />
        <StoryViewersSheet storyId={String(story.id)} open={viewersOpen} onOpenChange={setViewersOpen} />
        <AddToHighlightDialog storyId={String(story.id)} username={group.member.username} open={highlightOpen} onOpenChange={setHighlightOpen} />
      </DialogContent>
    </Dialog>
  )
}
