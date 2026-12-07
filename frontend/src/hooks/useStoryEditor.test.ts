import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { OVERLAY_LIMITS, emptyOverlay } from '../lib/story-overlays'
import { useStoryEditor } from './useStoryEditor'

describe('useStoryEditor', () => {
  it('adds, updates, moves and removes elements', () => {
    const { result } = renderHook(() => useStoryEditor())
    act(() => { result.current.addText() })
    const text = result.current.overlay.texts[0]
    expect(text.text).toBe('')

    act(() => result.current.updateText(text.id, { text: 'Hi' }))
    act(() => result.current.moveElement(text.id, 150, -10))
    expect(result.current.overlay.texts[0]).toMatchObject({ text: 'Hi', x: 100, y: 0 })

    act(() => result.current.removeElement(text.id))
    expect(result.current.overlay.texts).toHaveLength(0)
  })

  it('undoes and clears strokes', () => {
    const { result } = renderHook(() => useStoryEditor())
    act(() => result.current.addStroke([[0, 0], [1, 1]]))
    act(() => result.current.addStroke([[2, 2], [3, 3]]))
    act(() => result.current.undoStroke())
    expect(result.current.overlay.strokes).toHaveLength(1)
    act(() => result.current.clearStrokes())
    expect(result.current.overlay.strokes).toHaveLength(0)
  })

  it('stops at the text cap without disabling Share', () => {
    const { result } = renderHook(() => useStoryEditor())
    for (let i = 0; i < OVERLAY_LIMITS.maxTexts + 5; i++) act(() => result.current.addText())
    expect(result.current.overlay.texts).toHaveLength(OVERLAY_LIMITS.maxTexts)
    // Exactly at the cap is still a valid document.
    expect(result.current.limitReached).toBe(false)
  })

  it('never exceeds the point budget', () => {
    const { result } = renderHook(() => useStoryEditor())
    const huge = Array.from({ length: OVERLAY_LIMITS.maxPoints + 100 }, () => [1, 1] as [number, number])

    act(() => result.current.addStroke(huge))

    expect(result.current.overlay.strokes[0].points).toHaveLength(OVERLAY_LIMITS.maxPoints)
    expect(result.current.limitReached).toBe(false)
  })

  it('resets after a successful share', () => {
    const { result } = renderHook(() => useStoryEditor())
    act(() => result.current.addText())
    act(() => result.current.addStroke([[0, 0], [1, 1]]))

    act(() => result.current.reset())

    expect(result.current.overlay).toEqual(emptyOverlay())
    expect(result.current.selectedId).toBeNull()
  })

  it('normalizes hashtags and ignores empty labels', () => {
    const { result } = renderHook(() => useStoryEditor())
    act(() => result.current.addHashtag('  launch '))
    act(() => result.current.addLocation('   '))
    expect(result.current.overlay.stickers).toHaveLength(1)
    expect(result.current.overlay.stickers[0]).toMatchObject({ kind: 'hashtag', label: '#launch' })
  })
})
