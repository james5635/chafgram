import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { emptyOverlay } from '../lib/story-overlays'
import StoryOverlayLayer from './StoryOverlayLayer'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({ to, params, search, children }: Record<string, any>) => {
      let href = String(to)
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
        }
      }
      const query = search ? new URLSearchParams(search as Record<string, string>).toString() : ''
      return <a href={query ? `${href}?${query}` : href}>{children}</a>
    },
  }
})

describe('StoryOverlayLayer', () => {
  it('renders text, sticker links and strokes', () => {
    render(
      <StoryOverlayLayer
        mode="viewer"
        aspect={1}
        overlay={{
          version: 1,
          texts: [{ id: 't1', x: 50, y: 30, text: 'Hello', color: '#ffffff', size: 'md' }],
          stickers: [
            { id: 's1', x: 10, y: 10, kind: 'mention', memberId: '5', username: 'maya' },
            { id: 's2', x: 20, y: 20, kind: 'hashtag', label: '#launch' },
          ],
          strokes: [{ color: '#ffffff', width: 2, points: [[0, 0], [10, 10]] }],
        }}
      />,
    )

    expect(screen.getByText('Hello')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '@maya' })).toHaveAttribute('href', '/profile/maya')
    expect(screen.getByRole('link', { name: '#launch' })).toHaveAttribute('href', '/search?q=%23launch')
    expect(document.querySelector('polyline')).not.toBeNull()
  })

  it('does not activate sticker links in the editor', () => {
    render(
      <StoryOverlayLayer
        mode="editor"
        aspect={1}
        overlay={{
          ...emptyOverlay(),
          stickers: [{ id: 's1', x: 10, y: 10, kind: 'mention', memberId: '5', username: 'maya' }],
        }}
      />,
    )

    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText('@maya')).toBeInTheDocument()
  })

  it('moves and removes an element from the keyboard', () => {
    const onMove = vi.fn()
    const onRemove = vi.fn()
    render(
      <StoryOverlayLayer
        mode="editor"
        aspect={1}
        onMove={onMove}
        onRemove={onRemove}
        overlay={{
          ...emptyOverlay(),
          texts: [{ id: 't', x: 50, y: 50, text: 'Hi', color: '#ffffff', size: 'md' }],
        }}
      />,
    )
    const element = screen.getByText('Hi')

    fireEvent.keyDown(element, { key: 'ArrowRight' })
    expect(onMove).toHaveBeenCalledWith('t', 51, 50)
    fireEvent.keyDown(element, { key: 'ArrowRight', shiftKey: true })
    expect(onMove).toHaveBeenCalledWith('t', 60, 50)
    fireEvent.keyDown(element, { key: 'Delete' })
    expect(onRemove).toHaveBeenCalledWith('t')
  })

  it('drags an element in the editor', () => {
    const onMove = vi.fn()
    render(
      <StoryOverlayLayer
        mode="editor"
        aspect={1}
        onMove={onMove}
        overlay={{
          ...emptyOverlay(),
          texts: [{ id: 't', x: 50, y: 50, text: 'Hi', color: '#ffffff', size: 'md' }],
        }}
      />,
    )
    const element = screen.getByText('Hi')
    vi.spyOn(element.parentElement!, 'getBoundingClientRect').mockReturnValue({
      left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect)

    fireEvent.pointerDown(element, { clientX: 50, clientY: 50, pointerId: 1 })
    fireEvent.pointerMove(element, { clientX: 70, clientY: 80 })

    expect(onMove).toHaveBeenCalledWith('t', 70, 80)
  })

  it('scales type with the media width', () => {
    // jsdom has no layout, so the layer uses the 400px reference width.
    render(
      <StoryOverlayLayer
        mode="viewer"
        aspect={1}
        overlay={{
          ...emptyOverlay(),
          texts: [{ id: 't', x: 50, y: 50, text: 'Hi', color: '#ffffff', size: 'md' }],
        }}
      />,
    )

    expect(screen.getByText('Hi')).toHaveStyle({ fontSize: '24px' })
  })

  it('renders text as text, never markup', () => {
    render(
      <StoryOverlayLayer
        mode="viewer"
        aspect={1}
        overlay={{
          ...emptyOverlay(),
          texts: [{ id: 't', x: 1, y: 1, text: '<img src=x onerror=alert(1)>', color: '#ffffff', size: 'sm' }],
        }}
      />,
    )

    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
    expect(document.querySelector('img')).toBeNull()
  })
})
