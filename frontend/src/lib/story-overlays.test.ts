import { describe, expect, it } from 'vitest'
import { emptyOverlay, parseOverlay, strokeViewBox, toSvgPoints } from './story-overlays'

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

  it('keeps stroke geometry isotropic', () => {
    // media 200x100 -> aspect 2 -> viewBox 0 0 100 50
    expect(strokeViewBox(2)).toBe('0 0 100 50')
    expect(toSvgPoints([[10, 50], [20, 25]], 2)).toBe('10,25 20,12.5')
  })
})
