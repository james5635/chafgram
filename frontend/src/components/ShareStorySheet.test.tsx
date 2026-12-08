import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { ConversationsDocument, ShareStoryDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import { Toaster } from './ui/toast'
import ShareStorySheet from './ShareStorySheet'

const writeText = vi.fn()

const CONVERSATIONS = {
  request: { query: ConversationsDocument, variables: { first: 50 } },
  result: {
    data: {
      conversations: [
        { __typename: 'Conversation', id: 'c1', type: 'group', title: 'Team chat', updatedAt: '2026-12-05T10:00:00Z' },
      ],
    },
  },
}

const SHARE = {
  request: { query: ShareStoryDocument, variables: { conversationId: 'c1', storyId: 's1' } },
  result: {
    data: {
      sendMessage: {
        __typename: 'Message',
        id: 'm1',
        conversationId: 'c1',
        senderId: '1',
        type: 'story',
        body: null,
        createdAt: '2026-12-05T10:00:00Z',
      },
    },
  },
}

function renderSheet(mocks: unknown[] = [CONVERSATIONS, SHARE], onOpenChange = vi.fn()) {
  render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <Toaster />
        <ShareStorySheet storyId="s1" open onOpenChange={onOpenChange} />
      </I18nProvider>
    </MockedProvider>,
  )
  return { onOpenChange }
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
})

describe('ShareStorySheet', () => {
  it('copies the permalink and sends the story into a conversation', async () => {
    writeText.mockResolvedValue(undefined)
    const { onOpenChange } = renderSheet()

    fireEvent.click(await screen.findByRole('button', { name: 'Copy link' }))
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/story/s1`)

    fireEvent.click(await screen.findByRole('button', { name: 'Team chat' }))
    await waitFor(() => expect(screen.getByText('Sent to your messages')).toBeInTheDocument())
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
