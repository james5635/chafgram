import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { ApolloLink, Observable } from '@apollo/client'
import {
  DeleteHighlightDocument,
  HighlightPlaybackDocument,
  HighlightsDocument,
  UpdateHighlightDocument,
} from '../generated/graphql'
import { I18nProvider } from '../i18n'
import EditHighlightDialog from './EditHighlightDialog'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice',
  avatarMediaId: null,
  avatarUrl: null,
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

const playbackMock = {
  request: { query: HighlightPlaybackDocument, variables: { id: 'h1' } },
  result: { data: { highlight: PLAYBACK } },
}

const highlightsMock = {
  request: { query: HighlightsDocument, variables: { username: 'alice' } },
  result: { data: { highlights: [HIGHLIGHT] } },
}

describe('EditHighlightDialog', () => {
  it('saves the title and a story cover', async () => {
    const onOpenChange = vi.fn()
    render(
      <MockedProvider mocks={[
        playbackMock,
        {
          request: { query: UpdateHighlightDocument, variables: { id: 'h1', title: 'Summer', coverStoryId: 's1' } },
          result: { data: { updateHighlight: { __typename: 'Highlight', id: 'h1', title: 'Summer' } } },
        },
        highlightsMock,
      ]}>
        <I18nProvider>
          <EditHighlightDialog highlight={HIGHLIGHT} username="alice" open onOpenChange={onOpenChange} />
        </I18nProvider>
      </MockedProvider>,
    )

    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Summer' } })
    fireEvent.click(await screen.findByRole('radio', { name: 'Story 1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('refreshes the profile row after saving', async () => {
    let highlightsCalls = 0
    const link = new ApolloLink((operation) => new Observable((observer) => {
      if (operation.operationName === 'Highlights') highlightsCalls++
      observer.next({
        data: operation.operationName === 'HighlightPlayback'
          ? { highlight: PLAYBACK }
          : operation.operationName === 'UpdateHighlight'
            ? { updateHighlight: { __typename: 'Highlight', id: 'h1', title: 'Summer' } }
            : { highlights: [HIGHLIGHT] },
      })
      observer.complete()
    }))
    render(
      <MockedProvider link={link}>
        <I18nProvider>
          <EditHighlightDialog highlight={HIGHLIGHT} username="alice" open onOpenChange={vi.fn()} />
        </I18nProvider>
      </MockedProvider>,
    )

    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Summer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(highlightsCalls).toBe(1))
  })

  it('deletes after confirmation', async () => {
    const onOpenChange = vi.fn()
    render(
      <MockedProvider mocks={[
        playbackMock,
        { request: { query: DeleteHighlightDocument, variables: { id: 'h1' } }, result: { data: { deleteHighlight: true } } },
        highlightsMock,
      ]}>
        <I18nProvider>
          <EditHighlightDialog highlight={HIGHLIGHT} username="alice" open onOpenChange={onOpenChange} />
        </I18nProvider>
      </MockedProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Delete highlight' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
