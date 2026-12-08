import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { HighlightsDocument, HighlightPlaybackDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import HighlightsRow from './HighlightsRow'

vi.mock('./StoryViewer', () => ({ default: () => <div data-testid="viewer" /> }))

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice',
  avatarMediaId: null,
  avatarUrl: null,
}

const HIGHLIGHT = {
  __typename: 'Highlight' as const,
  id: 'h1',
  title: 'Trip',
  coverUrl: '/api/media/1',
  coverKind: 'image',
  coverMediaId: null,
  coverStoryId: null,
  storyCount: 1,
  createdAt: '2026-12-08T10:00:00Z',
}

const STORY = {
  __typename: 'Story' as const,
  id: 's1',
  mediaId: 'm1',
  mediaUrl: '/api/media/1',
  mediaKind: 'image',
  createdAt: '2026-12-08T10:00:00Z',
  expiresAt: '2026-12-09T10:00:00Z',
  viewed: true,
  myReaction: null,
  overlays: null,
  author: MEMBER,
}

const PLAYBACK = {
  __typename: 'HighlightPlayback' as const,
  id: 'h1',
  title: 'Trip',
  owner: MEMBER,
  stories: [STORY],
}

describe('HighlightsRow', () => {
  it('renders rings and opens playback on tap', async () => {
    render(
      <MockedProvider mocks={[
        { request: { query: HighlightsDocument, variables: { username: 'alice' } }, result: { data: { highlights: [HIGHLIGHT] } } },
        { request: { query: HighlightPlaybackDocument, variables: { id: 'h1' } }, result: { data: { highlight: PLAYBACK } } },
      ]}>
        <I18nProvider><HighlightsRow username="alice" isSelf={false} /></I18nProvider>
      </MockedProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Trip' }))
    expect(await screen.findByTestId('viewer')).toBeInTheDocument()
  })

  it('renders nothing without highlights', async () => {
    render(
      <MockedProvider mocks={[
        { request: { query: HighlightsDocument, variables: { username: 'alice' } }, result: { data: { highlights: [] } } },
      ]}>
        <I18nProvider><HighlightsRow username="alice" isSelf={false} /></I18nProvider>
      </MockedProvider>,
    )

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Trip' })).not.toBeInTheDocument())
  })
})
