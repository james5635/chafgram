import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { StickerOverlay, StoryOverlay } from '../lib/story-overlays'
import { REFERENCE_WIDTH, STICKER_PX, TEXT_PX, strokeViewBox, toSvgPoints } from '../lib/story-overlays'

interface StoryOverlayLayerProps {
  overlay: StoryOverlay
  mode: 'viewer' | 'editor'
  /** Media width / height, used to keep strokes isotropic. */
  aspect: number
  selectedId?: string | null
  onSelect?: (id: string) => void
  onMove?: (id: string, x: number, y: number) => void
  onRemove?: (id: string) => void
  /** Editor draw mode: keep the overlay visible but out of the pointer path. */
  locked?: boolean
}

/** Shared overlay renderer: DOM text/stickers plus an SVG stroke layer. */
export default function StoryOverlayLayer({
  overlay,
  mode,
  aspect,
  selectedId,
  onSelect,
  onMove,
  onRemove,
  locked = false,
}: StoryOverlayLayerProps) {
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(0)
  const editable = mode === 'editor' && !locked
  // Sizes follow the 400px reference so editor, viewer and export agree.
  const scale = (width || REFERENCE_WIDTH) / REFERENCE_WIDTH

  useEffect(() => {
    if (!container) return
    const measure = () => setWidth(container.getBoundingClientRect().width)
    measure()
    if (typeof ResizeObserver !== 'function') return
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    return () => observer.disconnect()
  }, [container])

  function pointerPercent(event: React.PointerEvent, target: HTMLElement) {
    const rect = target.getBoundingClientRect()
    return {
      x: rect.width === 0 ? 0 : ((event.clientX - rect.left) / rect.width) * 100,
      y: rect.height === 0 ? 0 : ((event.clientY - rect.top) / rect.height) * 100,
    }
  }

  function startDrag(event: React.PointerEvent<HTMLElement>, id: string) {
    if (!editable) return
    const position = positionOf(overlay, id)
    const parent = event.currentTarget.parentElement ?? event.currentTarget
    const point = pointerPercent(event, parent)
    drag.current = { id, dx: position.x - point.x, dy: position.y - point.y }
    if (event.pointerId !== undefined) event.currentTarget.setPointerCapture?.(event.pointerId)
    onSelect?.(id)
  }

  function moveDrag(event: React.PointerEvent<HTMLElement>) {
    const current = drag.current
    if (!current || !onMove) return
    const parent = event.currentTarget.parentElement ?? event.currentTarget
    const point = pointerPercent(event, parent)
    onMove(current.id, clamp(point.x + current.dx), clamp(point.y + current.dy))
  }

  function elementProps(id: string) {
    if (!editable) return {}
    return {
      role: 'button',
      tabIndex: 0,
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => startDrag(event, id),
      onPointerMove: moveDrag,
      onPointerUp: () => { drag.current = null },
      onKeyDown: (event: React.KeyboardEvent) => {
        if (event.key === 'Enter' || event.key === ' ') {
          onSelect?.(id)
          return
        }
        if ((event.key === 'Delete' || event.key === 'Backspace') && onRemove) {
          event.preventDefault()
          onRemove(id)
          return
        }
        if (event.key.startsWith('Arrow') && onMove) {
          event.preventDefault()
          const step = event.shiftKey ? 10 : 1
          const position = positionOf(overlay, id)
          const x = position.x + (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0)
          const y = position.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0)
          onMove(id, clamp(x), clamp(y))
        }
      },
    }
  }

  return (
    <div ref={setContainer} className="pointer-events-none absolute inset-0 z-[15]" data-testid="story-overlay">
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox={strokeViewBox(aspect)}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {overlay.strokes.map((stroke, index) => (
          <polyline
            key={index}
            points={toSvgPoints(stroke.points, aspect)}
            fill="none"
            stroke={stroke.color}
            strokeWidth={stroke.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>

      {overlay.texts.map((text) => (
        <div
          key={text.id}
          {...elementProps(text.id)}
          aria-label={editable ? text.text : undefined}
          className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-pre-wrap break-words font-bold ${
            editable
              ? `pointer-events-auto cursor-grab rounded outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  selectedId === text.id ? 'ring-2 ring-white/70' : ''
                }`
              : ''
          }`}
          style={{
            left: `${text.x}%`,
            top: `${text.y}%`,
            color: text.color,
            fontSize: `${TEXT_PX[text.size] * scale}px`,
            textShadow: '0 1px 3px rgba(0, 0, 0, 0.55)',
          }}
        >
          {text.text}
        </div>
      ))}

      {overlay.stickers.map((sticker) => (
        <div
          key={sticker.id}
          {...elementProps(sticker.id)}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/55 px-2 py-1 font-semibold text-white backdrop-blur-sm ${
            editable
              ? `pointer-events-auto cursor-grab outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  selectedId === sticker.id ? 'ring-2 ring-white/70' : ''
                }`
              : ''
          }`}
          style={{ left: `${sticker.x}%`, top: `${sticker.y}%`, fontSize: `${STICKER_PX * scale}px` }}
        >
          <StickerContent sticker={sticker} links={mode === 'viewer'} />
        </div>
      ))}
    </div>
  )
}

function StickerContent({ sticker, links }: { sticker: StickerOverlay; links: boolean }) {
  if (sticker.kind === 'mention') {
    if (!links) return <span>@{sticker.username}</span>
    return (
      <Link
        to="/profile/$username"
        params={{ username: sticker.username }}
        className="pointer-events-auto text-white no-underline"
      >
        @{sticker.username}
      </Link>
    )
  }
  if (sticker.kind === 'hashtag') {
    if (!links) return <span>{sticker.label}</span>
    return (
      <Link
        to="/search"
        search={{ q: sticker.label }}
        className="pointer-events-auto text-white no-underline"
      >
        {sticker.label}
      </Link>
    )
  }
  return <span>{sticker.label}</span>
}

function positionOf(overlay: StoryOverlay, id: string) {
  const text = overlay.texts.find((item) => item.id === id)
  if (text) return { x: text.x, y: text.y }
  const sticker = overlay.stickers.find((item) => item.id === id)
  return sticker ? { x: sticker.x, y: sticker.y } : { x: 50, y: 50 }
}

function clamp(value: number) {
  return Math.min(100, Math.max(0, value))
}
