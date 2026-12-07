import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { MarkStoryViewedDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import StoryViewer from './StoryViewer'

const onClose = vi.fn()

const author = { __typename: 'Member' as const, id: '1', username: 'alice', displayName: 'Alice', avatarMediaId: null, avatarUrl: null }

const group = {
  __typename: 'StoryGroup' as const,
  member: author,
  hasUnseen: true,
  isSelf: false,
  stories: [
    { __typename: 'Story' as const, id: 's1', caption: null, mediaId: 'm1', mediaUrl: '/api/media/1', mediaKind: 'image', createdAt: '2026-12-07T10:00:00Z', expiresAt: '2026-12-08T10:00:00Z', viewed: false, author },
    { __typename: 'Story' as const, id: 's2', caption: null, mediaId: 'm2', mediaUrl: '/api/media/2', mediaKind: 'image', createdAt: '2026-12-07T10:05:00Z', expiresAt: '2026-12-08T10:05:00Z', viewed: false, author },
  ],
}

const VIEW_1 = { request: { query: MarkStoryViewedDocument, variables: { id: 's1' } }, result: { data: { markStoryViewed: true } } }
const VIEW_2 = { request: { query: MarkStoryViewedDocument, variables: { id: 's2' } }, result: { data: { markStoryViewed: true } } }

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

function renderViewer() {
  return render(
    <MockedProvider mocks={[VIEW_1, VIEW_2]}>
      <I18nProvider>
        <StoryViewer groups={[group]} initialGroup={0} onClose={onClose} />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  onClose.mockClear()
  stubMatchMedia(false)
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
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByLabelText('Next story'))
    act(() => { vi.advanceTimersByTime(5200) })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})
