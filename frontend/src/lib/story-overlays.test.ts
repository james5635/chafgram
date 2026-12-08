import { describe, expect, it } from 'vitest'
import { OVERLAY_LIMITS, canShareOverlay, emptyOverlay, parseOverlay, strokeViewBox, toSvgPoints } from './story-overlays'

describe('story overlays', () => {
  it('parses a valid document and degrades bad input', () => {
    expect(parseOverlay(JSON.stringify({ version: 1, texts: [], stickers: [], strokes: [] })))
      .toEqual(emptyOverlay())
    expect(parseOverlay('not json')).toEqual(emptyOverlay())
    expect(parseOverlay(null)).toEqual(emptyOverlay())
    expect(parseOverlay(JSON.stringify({ version: 2 }))).toEqual(emptyOverlay())
  })

  it('drops malformed elements but keeps valid ones', () => {
    const parsed = parseOverlay(JSON.stringify({
      version: 1,
      texts: [
        { id: 't1', x: 10, y: 20, text: 'Hi', color: '#ffffff', size: 'md' },
        { id: 'bad', x: 'nope', text: 'drop me' },
      ],
      stickers: [{ id: 's1', x: 5, y: 5, kind: 'mention', memberId: '5', username: 'maya' }],
      strokes: [],
    }))
    expect(parsed.texts).toHaveLength(1)
    expect(parsed.stickers[0]).toMatchObject({ kind: 'mention', username: 'maya' })
  })

  it('only allows shareable documents', () => {
    expect(canShareOverlay(emptyOverlay())).toBe(true)

    const atCap = {
      ...emptyOverlay(),
      texts: Array.from({ length: OVERLAY_LIMITS.maxTexts }, (_, i) => ({
        id: `t${i}`, x: 1, y: 1, text: 'a', color: '#ffffff', size: 'md' as const,
      })),
    }
    expect(canShareOverlay(atCap)).toBe(true)

    const overPoints = {
      ...emptyOverlay(),
      strokes: [{
        color: '#ffffff', width: 2,
        points: Array.from({ length: OVERLAY_LIMITS.maxPoints + 1 }, () => [1, 1] as [number, number]),
      }],
    }
    expect(canShareOverlay(overPoints)).toBe(false)

    const overBytes = {
      ...emptyOverlay(),
      texts: atCap.texts.map((text) => ({ ...text, text: 'x'.repeat(200) })),
      strokes: [{
        color: '#ffffff', width: 2,
        points: Array.from({ length: OVERLAY_LIMITS.maxPoints }, () => [99.123456, 99.654321] as [number, number]),
      }],
    }
    expect(canShareOverlay(overBytes)).toBe(false)
  })

  it('caps stroke points when parsing an oversized document', () => {
    const parsed = parseOverlay(JSON.stringify({
      version: 1,
      texts: [],
      stickers: [],
      strokes: [{
        color: '#ffffff', width: 2,
        points: Array.from({ length: OVERLAY_LIMITS.maxPoints + 10 }, () => [1, 1]),
      }],
    }))
    expect(parsed.strokes[0].points.length).toBeLessThanOrEqual(OVERLAY_LIMITS.maxPoints)
  })

  it('keeps stroke geometry isotropic', () => {
    // media 200x100 -> aspect 2 -> viewBox 0 0 100 50
    expect(strokeViewBox(2)).toBe('0 0 100 50')
    expect(toSvgPoints([[10, 50], [20, 25]], 2)).toBe('10,25 20,12.5')
  })
})
