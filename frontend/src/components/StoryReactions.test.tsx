import { MockedProvider } from '@apollo/client/testing/react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nProvider } from '../i18n'
import { ReactToStoryDocument, RemoveStoryReactionDocument } from '../generated/graphql'
import StoryReactions from './StoryReactions'

const story = {
  __typename: 'Story' as const,
  id: 's1',
  mediaId: 'm1',
  mediaUrl: '/api/media/1',
  mediaKind: 'image',
  createdAt: '2026-12-07T10:00:00Z',
  expiresAt: '2026-12-08T10:00:00Z',
  viewed: false,
  myReaction: null,
  overlays: null,
  author: {
    __typename: 'Member' as const,
    id: '1',
    username: 'alice',
    displayName: 'Alice',
    avatarMediaId: null,
    avatarUrl: null,
  },
}

const mocks = [
  {
    request: { query: ReactToStoryDocument, variables: { id: 's1', type: 'LOVE' } },
    result: { data: { reactToStory: { __typename: 'Story', id: 's1' } } },
  },
  {
    request: { query: RemoveStoryReactionDocument, variables: { id: 's1' } },
    result: { data: { removeStoryReaction: { __typename: 'Story', id: 's1' } } },
  },
]

describe('StoryReactions', () => {
  it('reacts with the tapped type and removes it when tapped again', async () => {
    const { rerender } = render(
      <MockedProvider mocks={mocks}>
        <I18nProvider><StoryReactions story={story} /></I18nProvider>
      </MockedProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Love' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Love' })).toHaveAttribute('aria-pressed', 'true'))

    rerender(
      <MockedProvider mocks={mocks}>
        <I18nProvider><StoryReactions story={{ ...story, myReaction: 'LOVE' }} /></I18nProvider>
      </MockedProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Love' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Love' })).toHaveAttribute('aria-pressed', 'false'))
  })
})
