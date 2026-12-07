import { afterEach, describe, expect, it, vi } from 'vitest'
import { drawOverlay, downloadedFileName, saveStoryToDevice } from './save-story'
import { emptyOverlay } from './story-overlays'
import type { StoryOverlay } from './story-overlays'

const overlayFixture: StoryOverlay = {
  version: 1,
  texts: [{ id: 't1', x: 50, y: 30, text: 'Hello', color: '#ffffff', size: 'md' }],
  stickers: [{ id: 's1', x: 25, y: 75, kind: 'mention', memberId: '5', username: 'maya' }],
  strokes: [{ color: '#ffffff', width: 2, points: [[0, 0], [10, 10]] }],
}

function recordingContext() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    font: '',
    textAlign: '',
    textBaseline: '',
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fillText: vi.fn(),
    drawImage: vi.fn(),
    measureText: vi.fn(() => ({ width: 40 })),
    roundRect: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('save story to device', () => {
  it('draws text, stickers and strokes at natural scale', () => {
    const ctx = recordingContext()

    drawOverlay(ctx as never, overlayFixture, 400, 800)

    expect(ctx.fillText).toHaveBeenCalledWith('Hello', 200, 240) // 50%, 30%
    expect(ctx.lineTo).toHaveBeenCalled()
    expect(ctx.fillText).toHaveBeenCalledWith('@maya', 100, 600) // 25%, 75%
    // The sticker gets a readable pill, not just floating text.
    expect(ctx.roundRect).toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalled()
  })

  it('scales type from the 400px reference', () => {
    const ctx = recordingContext()

    drawOverlay(ctx as never, overlayFixture, 800, 1600)

    expect(ctx.fillText).toHaveBeenCalledWith('Hello', 400, 480)
  })

  it('downloads the source file for video', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ blob: async () => new Blob(['v'], { type: 'video/mp4' }) })
    vi.stubGlobal('fetch', fetchMock)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn(() => 'blob:download')
    URL.revokeObjectURL = vi.fn()

    await saveStoryToDevice({
      fileUrl: 'blob:video',
      fileName: 'clip.mp4',
      mimeType: 'video/mp4',
      overlay: emptyOverlay(),
    })

    expect(fetchMock).toHaveBeenCalledWith('blob:video')
    expect(click).toHaveBeenCalled()
  })

  it('composites an image overlay into a png download', async () => {
    const ctx = recordingContext()
    const original = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation((tag: string, options?: ElementCreationOptions) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ctx,
          toBlob: (callback: (blob: Blob | null) => void) => callback(new Blob(['png'], { type: 'image/png' })),
        } as never
      }
      return original(tag, options)
    })
    class FakeImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      width = 400
      height = 800
      set src(_value: string) { queueMicrotask(() => this.onload?.()) }
    }
    vi.stubGlobal('Image', FakeImage)
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    URL.createObjectURL = vi.fn(() => 'blob:download')
    URL.revokeObjectURL = vi.fn()

    let downloadName = ''
    click.mockImplementation(function (this: HTMLAnchorElement) { downloadName = this.download })

    await saveStoryToDevice({
      fileUrl: 'blob:image',
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      overlay: overlayFixture,
    })

    expect(ctx.fillText).toHaveBeenCalled()
    expect(click).toHaveBeenCalled()
    expect(downloadName).toMatch(/^story-.*\.png$/)
  })

  it('names the download with a timestamp', () => {
    expect(downloadedFileName('photo.png', new Date('2026-12-07T10:00:00Z')))
      .toBe('story-2026-12-07T10-00-00.png')
  })
})
