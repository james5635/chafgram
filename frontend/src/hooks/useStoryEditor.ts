import { useState } from 'react'
import type { StickerOverlay, StoryOverlay, TextOverlay } from '../lib/story-overlays'
import { OVERLAY_LIMITS, canShareOverlay, emptyOverlay } from '../lib/story-overlays'

export interface StoryEditor {
  overlay: StoryOverlay
  selectedId: string | null
  limitReached: boolean
  select: (id: string | null) => void
  addText: () => void
  updateText: (id: string, patch: Partial<Pick<TextOverlay, 'text' | 'color' | 'size'>>) => void
  addMention: (member: { id: string; username: string }) => void
  addLocation: (label: string) => void
  addHashtag: (label: string) => void
  addStroke: (points: [number, number][], color?: string, width?: number) => void
  undoStroke: () => void
  clearStrokes: () => void
  moveElement: (id: string, x: number, y: number) => void
  removeElement: (id: string) => void
  reset: () => void
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `e-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value))
}

/** Overlay document state for the editor; caps mirror the server codec. */
export function useStoryEditor(): StoryEditor {
  const [overlay, setOverlay] = useState<StoryOverlay>(emptyOverlay)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const limitReached = !canShareOverlay(overlay)

  function addText() {
    if (overlay.texts.length >= OVERLAY_LIMITS.maxTexts) return
    const text: TextOverlay = {
      id: newId(),
      x: 50,
      y: 50,
      text: '',
      color: '#ffffff',
      size: 'md',
    }
    setOverlay((current) => ({ ...current, texts: [...current.texts, text] }))
    setSelectedId(text.id)
  }

  function updateText(id: string, patch: Partial<Pick<TextOverlay, 'text' | 'color' | 'size'>>) {
    setOverlay((current) => ({
      ...current,
      texts: current.texts.map((text) => {
        if (text.id !== id) return text
        const next = { ...text, ...patch }
        return { ...next, text: next.text.slice(0, OVERLAY_LIMITS.maxTextLength) }
      }),
    }))
  }

  function addSticker(sticker: StickerOverlay) {
    if (overlay.stickers.length >= OVERLAY_LIMITS.maxStickers) return
    setOverlay((current) => ({ ...current, stickers: [...current.stickers, sticker] }))
    setSelectedId(sticker.id)
  }

  function addMention(member: { id: string; username: string }) {
    addSticker({ id: newId(), x: 50, y: 50, kind: 'mention', memberId: member.id, username: member.username })
  }

  function addLocation(label: string) {
    const trimmed = label.trim().slice(0, OVERLAY_LIMITS.maxLabelLength)
    if (!trimmed) return
    addSticker({ id: newId(), x: 50, y: 50, kind: 'location', label: trimmed })
  }

  function addHashtag(label: string) {
    const tag = `#${label.replace(/^#+/, '').trim()}`.slice(0, OVERLAY_LIMITS.maxLabelLength)
    if (tag === '#') return
    addSticker({ id: newId(), x: 50, y: 50, kind: 'hashtag', label: tag })
  }

  function addStroke(points: [number, number][], color = '#ffffff', width = 2) {
    if (overlay.strokes.length >= OVERLAY_LIMITS.maxStrokes) return
    const used = overlay.strokes.reduce((sum, stroke) => sum + stroke.points.length, 0)
    const room = OVERLAY_LIMITS.maxPoints - used
    if (room < 2) return
    const clean = points
      .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
      .slice(0, room)
      .map(([x, y]) => [clamp(x), clamp(y)] as [number, number])
    if (clean.length < 2) return
    setOverlay((current) => ({
      ...current,
      strokes: [...current.strokes, { color, width, points: clean }],
    }))
  }

  function undoStroke() {
    setOverlay((current) => ({ ...current, strokes: current.strokes.slice(0, -1) }))
  }

  function clearStrokes() {
    setOverlay((current) => ({ ...current, strokes: [] }))
  }

  function moveElement(id: string, x: number, y: number) {
    const nextX = clamp(x)
    const nextY = clamp(y)
    setOverlay((current) => ({
      ...current,
      texts: current.texts.map((text) => (text.id === id ? { ...text, x: nextX, y: nextY } : text)),
      stickers: current.stickers.map((sticker) => (
        sticker.id === id ? { ...sticker, x: nextX, y: nextY } : sticker
      )),
    }))
  }

  function removeElement(id: string) {
    setOverlay((current) => ({
      ...current,
      texts: current.texts.filter((text) => text.id !== id),
      stickers: current.stickers.filter((sticker) => sticker.id !== id),
    }))
    setSelectedId((current) => (current === id ? null : current))
  }

  function reset() {
    setOverlay(emptyOverlay())
    setSelectedId(null)
  }

  return {
    overlay,
    selectedId,
    limitReached,
    select: setSelectedId,
    addText,
    updateText,
    addMention,
    addLocation,
    addHashtag,
    addStroke,
    undoStroke,
    clearStrokes,
    moveElement,
    removeElement,
    reset,
  }
}
