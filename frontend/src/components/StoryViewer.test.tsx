import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { ApolloLink, Observable } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing/react'
import { MarkStoryViewedDocument } from '../generated/graphql'
import type { StoryTrayQuery } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import StoryViewer from './StoryViewer'

const { duration } = vi.hoisted(() => ({ duration: { ms: 5000 } }))
vi.mock('../hooks/useStoryDurations', () => ({ useStoryAutoAdvanceMs: () => duration.ms }))

vi.mock('./StoryReplySheet', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="reply" /> : null),
}))
vi.mock('./ShareStorySheet', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="share" /> : null),
}))
vi.mock('./StoryReportDialog', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="report" /> : null),
}))
vi.mock('./AddToHighlightDialog', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="add-highlight" /> : null),
}))
vi.mock('./StoryViewersSheet', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="viewers" /> : null),
}))

// TanStack Router's Link requires router context; mock it as a plain anchor.
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({ to, params, children, ...rest }: Record<string, any>) => {
      let href = String(to)
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
        }
      }
      return <a href={href} {...rest}>{children}</a>
    },
  }
})

const onClose = vi.fn()

const author = { __typename: 'Member' as const, id: '1', username: 'alice', displayName: 'Alice', avatarMediaId: null, avatarUrl: null }
const other = { __typename: 'Member' as const, id: '2', username: 'bob', displayName: 'Bob', avatarMediaId: null, avatarUrl: null }

const segment = (id: string, owner: typeof author, mediaKind = 'image') => ({
  __typename: 'Story' as const,
  id,
  mediaId: `m-${id}`,
  mediaUrl: `/api/media/${id}`,
  mediaKind,
  createdAt: '2026-12-07T10:00:00Z',
  expiresAt: '2026-12-08T10:00:00Z',
  viewed: false,
  myReaction: null,
  overlays: null,
  author: owner,
})

const group = {
  __typename: 'StoryGroup' as const,
  member: author,
  hasUnseen: true,
  isSelf: false,
  stories: [segment('s1', author), segment('s2', author)],
}

const single = (owner: typeof author, id: string, mediaKind = 'image') => ({
  __typename: 'StoryGroup' as const,
  member: owner,
  hasUnseen: true,
  isSelf: false,
  stories: [segment(id, owner, mediaKind)],
})

const markSpy = vi.fn()
const VIEW_1 = {
  request: { query: MarkStoryViewedDocument, variables: { id: 's1' } },
  result: { data: { markStoryViewed: true } },
}
const VIEW_2 = {
  request: { query: MarkStoryViewedDocument, variables: { id: 's2' } },
  result: { data: { markStoryViewed: true } },
}
const VIEW_S1 = { request: { query: MarkStoryViewedDocument, variables: { id: 'v1' } }, result: { data: { markStoryViewed: true } } }
const VIEW_B1 = { request: { query: MarkStoryViewedDocument, variables: { id: 'b1' } }, result: { data: { markStoryViewed: true } } }

function stubMatchMedia(reducedMotion: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reducedMotion : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  })
}

function renderViewer(groups: StoryTrayQuery['storyTray'] = [group], initialGroup = 0, mocks: unknown[] = [VIEW_1, VIEW_2], initialStoryIndex = 0) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <StoryViewer groups={groups} initialGroup={initialGroup} onClose={onClose} initialStoryIndex={initialStoryIndex} />
      </I18nProvider>
    </MockedProvider>,
  )
}

let play: ReturnType<typeof vi.fn>
let pause: ReturnType<typeof vi.fn>

beforeEach(() => {
  vi.useFakeTimers()
  onClose.mockClear()
  duration.ms = 5000
  markSpy.mockClear()
  stubMatchMedia(false)
  play = vi.fn(() => Promise.resolve())
  pause = vi.fn()
  window.HTMLMediaElement.prototype.play = play as unknown as typeof HTMLMediaElement.prototype.play
  window.HTMLMediaElement.prototype.pause = pause as unknown as typeof HTMLMediaElement.prototype.pause
})

afterEach(() => {
  vi.useRealTimers()
})

describe('StoryViewer', () => {
  it('auto-advances after five seconds', () => {
    renderViewer()
    expect(screen.getByLabelText('Story 1 of 2')).toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(5200) })

    expect(screen.getByLabelText('Story 2 of 2')).toBeInTheDocument()
  })

  it('advances on the configured duration', () => {
    duration.ms = 3000
    renderViewer()

    act(() => { vi.advanceTimersByTime(2200) })
    expect(screen.getByLabelText('Story 1 of 2')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByLabelText('Story 2 of 2')).toBeInTheDocument()
  })

  it('pauses and resumes', () => {
    renderViewer()

    fireEvent.click(screen.getByLabelText('Pause'))
    act(() => { vi.advanceTimersByTime(6000) })
    expect(screen.getByLabelText('Story 1 of 2')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Play'))
    act(() => { vi.advanceTimersByTime(5200) })
    expect(screen.getByLabelText('Story 2 of 2')).toBeInTheDocument()
  })

  it('navigates with tap zones and the keyboard', () => {
    renderViewer()

    fireEvent.click(screen.getByLabelText('Next story'))
    expect(screen.getByLabelText('Story 2 of 2')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Previous story'))
    expect(screen.getByLabelText('Story 1 of 2')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(screen.getByLabelText('Story 2 of 2')).toBeInTheDocument()
  })

  it('does not auto-advance with reduced motion', () => {
    stubMatchMedia(true)
    renderViewer()

    act(() => { vi.advanceTimersByTime(6000) })

    expect(screen.getByLabelText('Story 1 of 2')).toBeInTheDocument()
  })

  it('closes on Escape and after the last story', () => {
    renderViewer()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()

    const before = onClose.mock.calls.length
    fireEvent.click(screen.getByLabelText('Next story'))
    act(() => { vi.advanceTimersByTime(5200) })
    expect(onClose.mock.calls.length).toBeGreaterThan(before)
  })

  it('marks a story viewed exactly once', async () => {
    const link = new ApolloLink((operation) => new Observable((observer) => {
      if (operation.operationName === 'MarkStoryViewed') markSpy()
      observer.next({
        data: operation.operationName === 'Me'
          ? { me: null }
          : { markStoryViewed: true },
      })
      observer.complete()
    }))

    render(
      <MockedProvider link={link}>
        <I18nProvider>
          <StoryViewer groups={[single(author, 'v1')]} initialGroup={0} onClose={onClose} />
        </I18nProvider>
      </MockedProvider>,
    )

    await act(async () => { await Promise.resolve() })

    expect(markSpy).toHaveBeenCalledTimes(1)
  })

  it('keeps the opened author when the tray reorders after a view', () => {
    const first = single(author, 'a1')
    const second = single(other, 'b1')
    const { rerender } = renderViewer([first, second], 1, [VIEW_B1])

    expect(screen.getByText('Bob')).toBeInTheDocument()

    // A refetch after markViewed sorts the newly viewed group behind the unseen one.
    rerender(
      <MockedProvider mocks={[VIEW_B1] as never}>
        <I18nProvider>
          <StoryViewer groups={[second, first]} initialGroup={0} onClose={onClose} />
        </I18nProvider>
      </MockedProvider>,
    )

    expect(screen.getByText('Bob')).toBeInTheDocument()
    expect(screen.getByLabelText('Story 1 of 1')).toBeInTheDocument()
  })

  it('pauses video playback and never advances while paused', () => {
    renderViewer([single(author, 'v1', 'video')], 0, [VIEW_S1])
    const video = document.querySelector('video')!

    expect(play).toHaveBeenCalled()

    fireEvent.click(screen.getByLabelText('Pause'))
    expect(pause).toHaveBeenCalled()
    fireEvent.ended(video)
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Story 1 of 1')).toBeInTheDocument()

    fireEvent.click(screen.getByLabelText('Play'))
    fireEvent.ended(video)
    expect(onClose).toHaveBeenCalled()
  })

  it('does not auto-advance a manually played video with reduced motion', () => {
    stubMatchMedia(true)
    renderViewer([single(author, 'v1', 'video')], 0, [VIEW_S1])

    fireEvent.ended(document.querySelector('video')!)

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Story 1 of 1')).toBeInTheDocument()
  })

  it('lets reduced-motion viewers start a video manually', () => {
    stubMatchMedia(true)
    renderViewer([single(author, 'v1', 'video')], 0, [VIEW_S1])

    expect(screen.getByLabelText('Play')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Play'))
    expect(play).toHaveBeenCalled()

    fireEvent.ended(document.querySelector('video')!)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('opens the reply sheet only on swipe up', () => {
    renderViewer()
    fireEvent.click(screen.getByLabelText('Next story'))
    expect(screen.queryByTestId('reply')).not.toBeInTheDocument()

    const surface = screen.getByTestId('story-surface')
    fireEvent.pointerDown(surface, { clientX: 100, clientY: 300 })
    fireEvent.pointerUp(surface, { clientX: 100, clientY: 200 })
    expect(screen.getByTestId('reply')).toBeInTheDocument()
  })

  it('pauses auto-advance while the reply sheet is open', () => {
    renderViewer()
    const surface = screen.getByTestId('story-surface')
    fireEvent.pointerDown(surface, { clientX: 100, clientY: 300 })
    fireEvent.pointerUp(surface, { clientX: 100, clientY: 200 })
    act(() => { vi.advanceTimersByTime(6000) })
    expect(screen.getByLabelText('Story 1 of 2')).toBeInTheDocument()
  })

  it('read-only playback hides interactions and does not mark views', async () => {
    const markSpy = vi.fn()
    const link = new ApolloLink((operation) => new Observable((observer) => {
      if (operation.operationName === 'MarkStoryViewed') markSpy()
      observer.next({ data: operation.operationName === 'Me' ? { me: null } : { markStoryViewed: true } })
      observer.complete()
    }))
    render(
      <MockedProvider link={link}>
        <I18nProvider>
          <StoryViewer groups={[group]} initialGroup={0} onClose={onClose} readOnly />
        </I18nProvider>
      </MockedProvider>,
    )
    await act(async () => { await Promise.resolve() })

    expect(markSpy).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Send to…')).not.toBeInTheDocument()
    expect(screen.queryByTestId('reply')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('React to this story')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Pause')).toBeInTheDocument()
  })

  it('opens the share sheet from the header', () => {
    renderViewer()
    fireEvent.click(screen.getByLabelText('Send to…'))
    expect(screen.getByTestId('share')).toBeInTheDocument()
  })

  it('opens report from the more menu', async () => {
    vi.useRealTimers()
    renderViewer()
    fireEvent.click(screen.getByLabelText('More options'))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Report story' }))
    expect(screen.getByTestId('report')).toBeInTheDocument()
  })

  it('shows the viewer list only for your own story', () => {
    const { unmount } = renderViewer()
    expect(screen.queryByLabelText('Viewers')).not.toBeInTheDocument()
    unmount()

    renderViewer([{ ...single(author, 'v1'), isSelf: true }], 0, [VIEW_S1])
    fireEvent.click(screen.getByLabelText('Viewers'))
    expect(screen.getByTestId('viewers')).toBeInTheDocument()
  })

  it('ignores viewer shortcuts while a sheet is open', () => {
    renderViewer()
    const surface = screen.getByTestId('story-surface')
    fireEvent.pointerDown(surface, { clientX: 100, clientY: 300 })
    fireEvent.pointerUp(surface, { clientX: 100, clientY: 200 })
    expect(screen.getByTestId('reply')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(screen.getByLabelText('Story 1 of 2')).toBeInTheDocument()

    const space = createEvent.keyDown(window, { key: ' ' })
    fireEvent(window, space)
    expect(space.defaultPrevented).toBe(false)
  })

  it('does not treat a drag inside a sheet as a viewer swipe', () => {
    renderViewer()
    const surface = screen.getByTestId('story-surface')
    fireEvent.pointerDown(surface, { clientX: 100, clientY: 300 })
    fireEvent.pointerUp(surface, { clientX: 100, clientY: 200 })

    const reply = screen.getByTestId('reply')
    fireEvent.pointerDown(reply, { clientX: 100, clientY: 300 })
    fireEvent.pointerUp(reply, { clientX: 100, clientY: 400 })

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByTestId('reply')).toBeInTheDocument()
  })

  it('opens add-to-highlight for your own story', async () => {
    vi.useRealTimers()
    renderViewer([{ ...single(author, 'v1'), isSelf: true }], 0, [VIEW_S1])
    fireEvent.click(screen.getByLabelText('More options'))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add to highlight' }))
    expect(screen.getByTestId('add-highlight')).toBeInTheDocument()
  })

  it('links the author avatar to their profile', () => {
    renderViewer()
    expect(screen.getByRole('link', { name: 'Alice' })).toHaveAttribute('href', '/profile/alice')
  })

  it('renders the story overlays over the media', async () => {
    const withOverlay = {
      ...single(author, 'v1'),
      stories: [{
        ...segment('v1', author),
        overlays: '{"version":1,"texts":[{"id":"t1","x":50,"y":50,"text":"Overlay!","color":"#ffffff","size":"md"}],"stickers":[],"strokes":[]}',
      }],
    }
    renderViewer([withOverlay], 0, [VIEW_S1])

    expect(screen.getByText('Overlay!')).toBeInTheDocument()
  })

  it('starts at the requested story', () => {
    renderViewer([group], 0, [VIEW_1, VIEW_2], 1)
    expect(screen.getByLabelText('Story 2 of 2')).toBeInTheDocument()
  })

  it('records an exit only when leaving early', async () => {
    let exits = 0
    const link = new ApolloLink((operation) => new Observable((observer) => {
      if (operation.operationName === 'RecordStoryExit') exits++
      observer.next({
        data: operation.operationName === 'Me'
          ? { me: null }
          : { markStoryViewed: true, recordStoryExit: true },
      })
      observer.complete()
    }))
    render(
      <MockedProvider link={link}>
        <I18nProvider><StoryViewer groups={[group]} initialGroup={0} onClose={onClose} /></I18nProvider>
      </MockedProvider>,
    )
    await act(async () => { await Promise.resolve() })

    fireEvent.click(screen.getByLabelText('Close'))
    await act(async () => { await Promise.resolve() })

    expect(exits).toBe(1)
  })

  it('does not record an exit for the author', async () => {
    let exits = 0
    const link = new ApolloLink((operation) => new Observable((observer) => {
      if (operation.operationName === 'RecordStoryExit') exits++
      observer.next({
        data: operation.operationName === 'Me'
          ? { me: null }
          : { markStoryViewed: true, recordStoryExit: true },
      })
      observer.complete()
    }))
    render(
      <MockedProvider link={link}>
        <I18nProvider>
          <StoryViewer groups={[{ ...single(author, 'v1'), isSelf: true }]} initialGroup={0} onClose={onClose} />
        </I18nProvider>
      </MockedProvider>,
    )
    await act(async () => { await Promise.resolve() })

    fireEvent.click(screen.getByLabelText('Close'))
    await act(async () => { await Promise.resolve() })

    expect(exits).toBe(0)
  })

  it('does not record an exit after finishing or in read-only playback', async () => {
    let exits = 0
    const link = new ApolloLink((operation) => new Observable((observer) => {
      if (operation.operationName === 'RecordStoryExit') exits++
      observer.next({
        data: operation.operationName === 'Me'
          ? { me: null }
          : { markStoryViewed: true, recordStoryExit: true },
      })
      observer.complete()
    }))
    const { unmount } = render(
      <MockedProvider link={link}>
        <I18nProvider><StoryViewer groups={[single(author, 'v1')]} initialGroup={0} onClose={onClose} /></I18nProvider>
      </MockedProvider>,
    )
    await act(async () => { await Promise.resolve() })
    act(() => { vi.advanceTimersByTime(5200) })
    await act(async () => { await Promise.resolve() })
    expect(exits).toBe(0)
    unmount()

    render(
      <MockedProvider link={link}>
        <I18nProvider><StoryViewer groups={[group]} initialGroup={0} onClose={onClose} readOnly /></I18nProvider>
      </MockedProvider>,
    )
    await act(async () => { await Promise.resolve() })
    fireEvent.click(screen.getByLabelText('Close'))
    await act(async () => { await Promise.resolve() })
    expect(exits).toBe(0)
  })

  it('clears the image timer on unmount', () => {
    const clearInterval = vi.spyOn(window, 'clearInterval')
    const { unmount } = renderViewer()
    act(() => { vi.advanceTimersByTime(1000) })

    unmount()

    expect(clearInterval).toHaveBeenCalled()
    clearInterval.mockRestore()
  })
})
