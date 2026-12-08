import { useRef, useState } from 'react'
import { useI18n } from '../i18n'
import type { StoryEditor as StoryEditorState } from '../hooks/useStoryEditor'
import { strokeViewBox, toSvgPoints } from '../lib/story-overlays'
import StoryOverlayLayer from './StoryOverlayLayer'
import StoryStickerMenu from './StoryStickerMenu'
import { Button } from './ui/button'
import { Textarea } from './ui/textarea'
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group'

const COLORS = ['#ffffff', '#1e5a48', '#f4b400', '#e05d5d']
const WIDTHS = [1, 2, 4]
const SIZES = ['sm', 'md', 'lg'] as const

type Point = [number, number]

/** Compose overlays over the picked media; the hook owns the document. */
export default function StoryEditor({
  mediaUrl,
  mediaKind,
  editor,
}: {
  mediaUrl: string
  mediaKind: string
  editor: StoryEditorState
}) {
  const { t } = useI18n()
  const [mode, setMode] = useState<'text' | 'draw' | 'sticker'>('text')
  const [aspect, setAspect] = useState(9 / 16)
  const [liveStroke, setLiveStroke] = useState<Point[] | null>(null)
  const [drawColor, setDrawColor] = useState('#ffffff')
  const [drawWidth, setDrawWidth] = useState(2)
  const drawing = useRef(false)

  const selectedText = editor.overlay.texts.find((text) => text.id === editor.selectedId)
  const selectedSticker = editor.overlay.stickers.find((sticker) => sticker.id === editor.selectedId)

  function point(event: React.PointerEvent<HTMLDivElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = rect.width === 0 ? 0 : ((event.clientX - rect.left) / rect.width) * 100
    const y = rect.height === 0 ? 0 : ((event.clientY - rect.top) / rect.height) * 100
    return [Math.min(100, Math.max(0, x)), Math.min(100, Math.max(0, y))]
  }

  function drawStart(event: React.PointerEvent<HTMLDivElement>) {
    if (mode !== 'draw') return
    if (event.pointerId !== undefined) event.currentTarget.setPointerCapture?.(event.pointerId)
    drawing.current = true
    setLiveStroke([point(event)])
  }

  function drawMove(event: React.PointerEvent<HTMLDivElement>) {
    if (mode !== 'draw' || !drawing.current) return
    const next = point(event)
    setLiveStroke((current) => (current ? [...current, next] : current))
  }

  function drawEnd() {
    if (drawing.current && liveStroke && liveStroke.length >= 2) {
      editor.addStroke(liveStroke, drawColor, drawWidth)
    }
    drawing.current = false
    setLiveStroke(null)
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        data-testid="editor-surface"
        className="relative mx-auto w-full max-w-xs touch-none overflow-hidden rounded-xl bg-black"
        style={{ aspectRatio: aspect }}
        onPointerDown={drawStart}
        onPointerMove={drawMove}
        onPointerUp={drawEnd}
        onPointerLeave={drawEnd}
      >
        {mediaKind === 'video' ? (
          <video
            src={mediaUrl}
            autoPlay
            muted
            loop
            playsInline
            onLoadedMetadata={(event) => {
              const video = event.currentTarget
              if (video.videoWidth && video.videoHeight) setAspect(video.videoWidth / video.videoHeight)
            }}
            className="absolute inset-0 h-full w-full object-contain"
          />
        ) : (
          <img
            src={mediaUrl}
            alt=""
            onLoad={(event) => {
              const image = event.currentTarget
              if (image.naturalWidth && image.naturalHeight) setAspect(image.naturalWidth / image.naturalHeight)
            }}
            className="absolute inset-0 h-full w-full object-contain"
          />
        )}

        <StoryOverlayLayer
          overlay={editor.overlay}
          mode="editor"
          aspect={aspect}
          locked={mode === 'draw'}
          selectedId={editor.selectedId}
          onSelect={editor.select}
          onMove={editor.moveElement}
          onRemove={editor.removeElement}
        />

        {liveStroke && (
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox={strokeViewBox(aspect)}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              points={toSvgPoints(liveStroke, aspect)}
              fill="none"
              stroke={drawColor}
              strokeWidth={drawWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>

      <ToggleGroup
        value={[mode]}
        onValueChange={(value) => {
          const next = Array.isArray(value) ? value[0] : value
          if (next === 'text' || next === 'draw' || next === 'sticker') setMode(next)
        }}
        aria-label={t('stories.editor.tools')}
        className="flex gap-2"
      >
        <ToggleGroupItem value="text">{t('stories.editor.text')}</ToggleGroupItem>
        <ToggleGroupItem value="draw">{t('stories.editor.draw')}</ToggleGroupItem>
        <ToggleGroupItem value="sticker">{t('stories.editor.sticker')}</ToggleGroupItem>
      </ToggleGroup>

      {mode === 'text' && (
        <div className="flex flex-col gap-2">
          <Button type="button" variant="outline" onClick={editor.addText}>
            {t('stories.editor.addText')}
          </Button>

          {selectedText && (
            <>
              <Textarea
                aria-label={t('stories.editor.storyText')}
                value={selectedText.text}
                rows={2}
                onChange={(event) => editor.updateText(selectedText.id, { text: event.target.value })}
              />
              <div className="flex items-center gap-2" role="group" aria-label={t('stories.editor.color')}>
                {COLORS.map((color) => (
                  <Button
                    key={color}
                    type="button"
                    size="icon-xs"
                    aria-label={`${t('stories.editor.color')} ${color}`}
                    aria-pressed={selectedText.color === color}
                    onClick={() => editor.updateText(selectedText.id, { color })}
                    style={{ backgroundColor: color }}
                    className="rounded-full border border-[var(--line)]"
                  />
                ))}
              </div>
              <ToggleGroup
                value={[selectedText.size]}
                onValueChange={(value) => {
                  const next = Array.isArray(value) ? value[0] : value
                  if (next === 'sm' || next === 'md' || next === 'lg') {
                    editor.updateText(selectedText.id, { size: next })
                  }
                }}
                aria-label={t('stories.editor.size')}
                className="flex gap-2"
              >
                {SIZES.map((size) => (
                  <ToggleGroupItem key={size} value={size}>{size.toUpperCase()}</ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Button type="button" variant="destructive" onClick={() => editor.removeElement(selectedText.id)}>
                {t('stories.editor.delete')}
              </Button>
            </>
          )}
        </div>
      )}

      {mode === 'sticker' && (
        <>
          <StoryStickerMenu editor={editor} />
          {selectedSticker && (
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink)]">
                {selectedSticker.kind === 'mention' ? `@${selectedSticker.username}` : selectedSticker.label}
              </span>
              <Button type="button" variant="destructive" onClick={() => editor.removeElement(selectedSticker.id)}>
                {t('stories.editor.delete')}
              </Button>
            </div>
          )}
        </>
      )}

      {mode === 'draw' && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2" role="group" aria-label={t('stories.editor.color')}>
            {COLORS.map((color) => (
              <Button
                key={color}
                type="button"
                size="icon-xs"
                aria-label={`${t('stories.editor.color')} ${color}`}
                aria-pressed={drawColor === color}
                onClick={() => setDrawColor(color)}
                style={{ backgroundColor: color }}
                className="rounded-full border border-[var(--line)]"
              />
            ))}
          </div>
          <ToggleGroup
            value={[String(drawWidth)]}
            onValueChange={(value) => {
              const next = Number(Array.isArray(value) ? value[0] : value)
              if (WIDTHS.includes(next)) setDrawWidth(next)
            }}
            aria-label={t('stories.editor.width')}
            className="flex gap-1"
          >
            {WIDTHS.map((width) => (
              <ToggleGroupItem key={width} value={String(width)}>{width}</ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Button type="button" variant="outline" onClick={editor.undoStroke} disabled={editor.overlay.strokes.length === 0}>
            {t('stories.editor.undo')}
          </Button>
          <Button type="button" variant="outline" onClick={editor.clearStrokes} disabled={editor.overlay.strokes.length === 0}>
            {t('stories.editor.clear')}
          </Button>
        </div>
      )}

      {editor.limitReached && (
        <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('stories.editor.limits')}</p>
      )}
    </div>
  )
}
