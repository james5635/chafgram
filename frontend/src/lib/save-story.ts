import type { StoryOverlay } from './story-overlays'
import { REFERENCE_WIDTH, STICKER_PX, TEXT_PX } from './story-overlays'

export interface SaveStoryInput {
  fileUrl: string
  fileName: string
  mimeType: string
  overlay: StoryOverlay
}

/** The canvas subset the overlay drawing needs; the real 2D context matches. */
interface OverlayContext {
  fillStyle: string | CanvasGradient | CanvasPattern
  strokeStyle: string | CanvasGradient | CanvasPattern
  lineWidth: number
  font: string
  textAlign: CanvasTextAlign
  textBaseline: CanvasTextBaseline
  beginPath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  stroke(): void
  fillText(text: string, x: number, y: number): void
  measureText(text: string): { width: number }
  roundRect?(x: number, y: number, width: number, height: number, radius: number): void
  fill?(): void
  fillRect?(x: number, y: number, width: number, height: number): void
}

/** Draw the overlay onto a canvas of the media's natural size. */
export function drawOverlay(
  ctx: OverlayContext,
  overlay: StoryOverlay,
  width: number,
  height: number,
): void {
  const scale = width / REFERENCE_WIDTH
  for (const stroke of overlay.strokes) {
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = (stroke.width / 100) * width
    ctx.beginPath()
    stroke.points.forEach(([x, y], index) => {
      const px = (x / 100) * width
      const py = (y / 100) * height
      if (index === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.stroke()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (const text of overlay.texts) {
    ctx.fillStyle = text.color
    ctx.font = `bold ${TEXT_PX[text.size] * scale}px sans-serif`
    ctx.fillText(text.text, (text.x / 100) * width, (text.y / 100) * height)
  }

  for (const sticker of overlay.stickers) {
    const label = sticker.kind === 'mention' ? `@${sticker.username}` : sticker.label
    const x = (sticker.x / 100) * width
    const y = (sticker.y / 100) * height
    ctx.font = `600 ${STICKER_PX * scale}px sans-serif`
    const textWidth = ctx.measureText(label).width
    const padding = 6 * scale
    const pillHeight = (STICKER_PX + 8) * scale
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
    if (ctx.roundRect && ctx.fill) {
      ctx.beginPath()
      ctx.roundRect(x - textWidth / 2 - padding, y - pillHeight / 2,
          textWidth + padding * 2, pillHeight, pillHeight / 2)
      ctx.fill()
    }
    else if (ctx.fillRect) {
      ctx.fillRect(x - textWidth / 2 - padding, y - pillHeight / 2,
          textWidth + padding * 2, pillHeight)
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillText(label, x, y)
  }
}

export async function saveStoryToDevice(input: SaveStoryInput): Promise<void> {
  if (input.mimeType.startsWith('video/')) {
    // Overlays are viewer-rendered for video; save the source file.
    const response = await fetch(input.fileUrl)
    download(await response.blob(), downloadedFileName(input.fileName))
    return
  }

  const image = await loadImage(input.fileUrl)
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth || image.width
  canvas.height = image.naturalHeight || image.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  drawOverlay(ctx, input.overlay, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Could not export the story')
  download(blob, downloadedFileName(input.fileName.replace(/\.[^.]+$/, '') + '.png'))
}

export function downloadedFileName(fileName: string, now = new Date()): string {
  const stamp = now.toISOString().replace(/\.\d{3}Z$/, '').replace(/:/g, '-')
  const dot = fileName.lastIndexOf('.')
  const extension = dot >= 0 ? fileName.slice(dot) : ''
  return `story-${stamp}${extension}`
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not load the media'))
    image.src = url
  })
}

function download(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Revoking synchronously can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
