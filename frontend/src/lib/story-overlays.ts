export type TextSize = 'sm' | 'md' | 'lg'

export interface TextOverlay {
  id: string
  x: number
  y: number
  text: string
  color: string
  size: TextSize
}

export type StickerOverlay =
  | { id: string; x: number; y: number; kind: 'mention'; memberId: string; username: string }
  | { id: string; x: number; y: number; kind: 'location' | 'hashtag'; label: string }

export interface StrokeOverlay {
  color: string
  width: number
  points: [number, number][]
}

export interface StoryOverlay {
  version: 1
  texts: TextOverlay[]
  stickers: StickerOverlay[]
  strokes: StrokeOverlay[]
}

/** Mirrors StoryOverlayCodec's server limits so Share is never started doomed. */
export const OVERLAY_LIMITS = {
  maxTexts: 20,
  maxStickers: 20,
  maxStrokes: 40,
  maxPoints: 5000,
  maxTextLength: 200,
  maxLabelLength: 80,
  maxBytes: 64 * 1024,
} as const

export const REFERENCE_WIDTH = 400
export const TEXT_PX: Record<TextSize, number> = { sm: 16, md: 24, lg: 34 }
export const STICKER_PX = 14

const SIZES: TextSize[] = ['sm', 'md', 'lg']
const COLOR = /^#[0-9a-fA-F]{6}$/

export function emptyOverlay(): StoryOverlay {
  return { version: 1, texts: [], stickers: [], strokes: [] }
}

export function serializeOverlay(overlay: StoryOverlay): string {
  return JSON.stringify(overlay)
}

export function totalPoints(overlay: StoryOverlay): number {
  return overlay.strokes.reduce((sum, stroke) => sum + stroke.points.length, 0)
}

/** The one rule for enabling Share; mirrors StoryOverlayCodec's limits. */
export function canShareOverlay(overlay: StoryOverlay): boolean {
  if (overlay.texts.length > OVERLAY_LIMITS.maxTexts
    || overlay.stickers.length > OVERLAY_LIMITS.maxStickers
    || overlay.strokes.length > OVERLAY_LIMITS.maxStrokes
    || totalPoints(overlay) > OVERLAY_LIMITS.maxPoints) return false
  return byteLength(serializeOverlay(overlay)) <= OVERLAY_LIMITS.maxBytes
}

function byteLength(value: string): number {
  return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(value).length : value.length
}

/** Defensive read: a legacy or malformed document degrades to no overlay. */
export function parseOverlay(json: string | null | undefined): StoryOverlay {
  if (!json) return emptyOverlay()
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return emptyOverlay()
  }
  if (!raw || typeof raw !== 'object') return emptyOverlay()
  const document = raw as Record<string, unknown>
  if (document.version !== 1) return emptyOverlay()

  const texts = Array.isArray(document.texts) ? document.texts.map(parseText).filter(isPresent) : []
  const stickers = Array.isArray(document.stickers) ? document.stickers.map(parseSticker).filter(isPresent) : []
  const strokes = Array.isArray(document.strokes) ? document.strokes.map(parseStroke).filter(isPresent) : []

  const cappedStrokes: StrokeOverlay[] = []
  let points = 0
  for (const stroke of strokes) {
    if (cappedStrokes.length >= OVERLAY_LIMITS.maxStrokes || points >= OVERLAY_LIMITS.maxPoints) break
    const trimmed = stroke.points.slice(0, OVERLAY_LIMITS.maxPoints - points)
    if (trimmed.length < 2) continue
    cappedStrokes.push({ ...stroke, points: trimmed })
    points += trimmed.length
  }

  return {
    version: 1,
    texts: texts.slice(0, OVERLAY_LIMITS.maxTexts),
    stickers: stickers.slice(0, OVERLAY_LIMITS.maxStickers),
    strokes: cappedStrokes,
  }
}

function parseText(raw: unknown): TextOverlay | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  if (typeof item.id !== 'string' || !isPosition(item.x) || !isPosition(item.y)
    || typeof item.text !== 'string' || item.text.length > OVERLAY_LIMITS.maxTextLength
    || typeof item.color !== 'string' || !COLOR.test(item.color)
    || !SIZES.includes(item.size as TextSize)) return null
  return {
    id: item.id,
    x: item.x,
    y: item.y,
    text: item.text,
    color: item.color,
    size: item.size as TextSize,
  }
}

function parseSticker(raw: unknown): StickerOverlay | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  if (typeof item.id !== 'string' || !isPosition(item.x) || !isPosition(item.y)) return null
  if (item.kind === 'mention') {
    if (typeof item.memberId !== 'string' || typeof item.username !== 'string') return null
    return { id: item.id, x: item.x, y: item.y, kind: 'mention', memberId: item.memberId, username: item.username }
  }
  if ((item.kind === 'location' || item.kind === 'hashtag')
    && typeof item.label === 'string' && item.label.length <= OVERLAY_LIMITS.maxLabelLength) {
    return { id: item.id, x: item.x, y: item.y, kind: item.kind, label: item.label }
  }
  return null
}

function parseStroke(raw: unknown): StrokeOverlay | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  if (typeof item.color !== 'string' || !COLOR.test(item.color)) return null
  if (typeof item.width !== 'number' || !Number.isFinite(item.width) || item.width < 0.5 || item.width > 5) return null
  if (!Array.isArray(item.points) || item.points.length < 2) return null
  const points: [number, number][] = []
  for (const point of item.points) {
    if (!Array.isArray(point) || point.length !== 2 || !isPosition(point[0]) || !isPosition(point[1])) return null
    points.push([point[0], point[1]])
  }
  return { color: item.color, width: item.width, points }
}

function isPosition(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
}

function isPresent<T>(value: T | null): value is T {
  return value !== null
}

/** SVG viewBox in width-percent units, derived from the media aspect ratio. */
export function strokeViewBox(aspect: number): string {
  const safe = Number.isFinite(aspect) && aspect > 0 ? aspect : 9 / 16
  return `0 0 100 ${100 / safe}`
}

/** Map y from height-percent to width-percent user units so strokes stay isotropic. */
export function toSvgPoints(points: [number, number][], aspect: number): string {
  const safe = Number.isFinite(aspect) && aspect > 0 ? aspect : 9 / 16
  return points.map(([x, y]) => `${x},${y / safe}`).join(' ')
}
