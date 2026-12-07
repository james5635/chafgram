import { MockedProvider } from '@apollo/client/testing/react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nProvider } from '../i18n'
import { ReplyToStoryDocument } from '../generated/graphql'
import StoryReplySheet from './StoryReplySheet'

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

describe('StoryReplySheet', () => {
  it('sends the reply with the story reference', async () => {
    const onOpenChange = vi.fn()
    render(
      <MockedProvider mocks={[{
        request: { query: ReplyToStoryDocument, variables: { userId: '1', body: '@alice Nice!', storyId: 's1' } },
        result: {
          data: {
            sendDirectMessage: {
              __typename: 'Message',
              id: 'm1',
              conversationId: 'c1',
              senderId: '2',
              type: 'story',
              body: '@alice Nice!',
              createdAt: 'now',
            },
          },
        },
      }]}>
        <I18nProvider>
          <StoryReplySheet story={story} open onOpenChange={onOpenChange} />
        </I18nProvider>
      </MockedProvider>,
    )

    const input = await screen.findByLabelText('Write a reply…')
    expect(input).toHaveValue('@alice ')
    fireEvent.change(input, { target: { value: '@alice Nice!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
