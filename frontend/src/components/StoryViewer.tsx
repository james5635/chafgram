import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { X } from 'lucide-react'
import { useI18n } from '../i18n'
import { MarkStoryViewedDocument, StoryTrayDocument } from '../generated/graphql'
import type { StoryTrayQuery } from '../generated/graphql'
import { formatCreatedAt } from '../lib/post-mappers'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'

type StoryGroup = StoryTrayQuery['storyTray'][number]

const DURATION_MS = 5000
const HOLD_MS = 400

/** Full-screen story player: segments, tap zones, pause, swipe and keyboard. */
export default function StoryViewer({
  groups,
  initialGroup,
  onClose,
}: {
  groups: StoryGroup[]
  initialGroup: number
  onClose: () => void
}) {
  const { t, language } = useI18n()
  const [groupIndex, setGroupIndex] = useState(initialGroup)
  const [storyIndex, setStoryIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [markViewed] = useMutation(MarkStoryViewedDocument, {
    refetchQueries: [StoryTrayDocument],
  })

  const reducedMotion = useMemo(
    () => typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )

  const group = groups[groupIndex]
  const story = group?.stories[storyIndex]
  const progressRef = useRef(0)
  progressRef.current = progress
  const marked = useRef<Set<string>>(new Set())
  const holdTimer = useRef<number | null>(null)
  const suppressClick = useRef(false)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)

  const advance = useCallback(() => {
    setProgress(0)
    if (!group) return
    if (storyIndex + 1 < group.stories.length) {
      setStoryIndex(storyIndex + 1)
      return
    }
    if (groupIndex + 1 < groups.length) {
      setGroupIndex(groupIndex + 1)
      setStoryIndex(0)
      return
    }
    onClose()
  }, [group, storyIndex, groupIndex, groups.length, onClose])

  const back = useCallback(() => {
    setProgress(0)
    if (storyIndex > 0) {
      setStoryIndex(storyIndex - 1)
      return
    }
    if (groupIndex > 0) {
      const previous = groups[groupIndex - 1]
      setGroupIndex(groupIndex - 1)
      setStoryIndex(previous.stories.length - 1)
    }
  }, [storyIndex, groupIndex, groups])

  // Record a view once per segment (the author is never recorded server-side).
  useEffect(() => {
    if (!story || story.viewed || marked.current.has(story.id)) return
    marked.current.add(story.id)
    void markViewed({ variables: { id: story.id } })
  }, [story, markViewed])

  // Image timer; videos advance on `ended` instead.
  useEffect(() => {
    if (paused || reducedMotion || !story || story.mediaKind === 'video') return
    const startedAt = Date.now() - progressRef.current * DURATION_MS
    const id = window.setInterval(() => {
      const next = (Date.now() - startedAt) / DURATION_MS
      if (next >= 1) {
        window.clearInterval(id)
        advance()
      } else {
        setProgress(next)
      }
    }, 100)
    return () => window.clearInterval(id)
  }, [paused, reducedMotion, story, advance])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      else if (event.key === 'ArrowRight') advance()
      else if (event.key === 'ArrowLeft') back()
      else if (event.key === ' ') {
        event.preventDefault()
        setPaused((current) => !current)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [advance, back, onClose])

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
    if (suppressClick.current) setPaused(false)
  }

  function centerClick() {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    setPaused((current) => !current)
  }

  if (!group || !story) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('stories.viewer')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black"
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
          if (dy > 0) onClose()
          else setPaused((current) => !current)
          return
        }
        if (Math.abs(dx) > 60) {
          if (dx > 0) back()
          else advance()
        }
      }}
    >
      <div className="relative flex h-full w-full max-w-md items-center justify-center overflow-hidden">
        {story.mediaKind === 'video' ? (
          <video
            key={story.id}
            src={story.mediaUrl}
            autoPlay={!reducedMotion}
            controls={reducedMotion}
            muted
            playsInline
            onEnded={advance}
            onTimeUpdate={(event) => {
              const video = event.currentTarget
              if (video.duration) setProgress(video.currentTime / video.duration)
            }}
            className="max-h-full max-w-full"
          />
        ) : (
          <img src={story.mediaUrl} alt={story.caption ?? ''} className="max-h-full max-w-full object-contain" />
        )}

        {story.caption && (
          <p className="absolute inset-x-4 bottom-6 z-20 m-0 rounded-lg bg-black/45 px-3 py-2 text-sm text-white">
            {story.caption}
          </p>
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
          <Avatar className="size-8" aria-label={group.member.displayName}>
            {group.member.avatarUrl && <AvatarImage src={group.member.avatarUrl} alt={group.member.displayName} />}
            <AvatarFallback name={group.member.displayName} seed={group.member.username} />
          </Avatar>
          <span className="text-sm font-semibold">{group.member.displayName}</span>
          <span className="text-xs text-white/70">{formatCreatedAt(story.createdAt, language)}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label={t('stories.close')}
            className="ml-auto text-white hover:bg-white/10 hover:text-white"
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <button
          type="button"
          onClick={back}
          aria-label={t('stories.previous')}
          className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-pointer bg-transparent"
        />
        <button
          type="button"
          onClick={centerClick}
          onPointerDown={holdStart}
          onPointerUp={holdEnd}
          onPointerLeave={holdEnd}
          aria-label={paused ? t('stories.play') : t('stories.pause')}
          className="absolute inset-y-0 left-1/3 z-10 w-1/3 cursor-pointer bg-transparent"
        />
        <button
          type="button"
          onClick={advance}
          aria-label={t('stories.next')}
          className="absolute inset-y-0 right-0 z-10 w-1/3 cursor-pointer bg-transparent"
        />
      </div>
    </div>
  )
}
