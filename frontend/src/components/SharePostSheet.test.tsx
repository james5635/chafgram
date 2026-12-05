import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { ConversationsDocument, SendMessageDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import { Toaster } from './ui/toast'
import SharePostSheet from './SharePostSheet'

const writeText = vi.fn()

const CONVERSATIONS = {
  request: { query: ConversationsDocument, variables: { first: 50 } },
  result: {
    data: {
      conversations: [
        { __typename: 'Conversation', id: 'c1', type: 'direct', title: 'Maya', updatedAt: '2026-12-05T10:00:00Z' },
      ],
    },
  },
}

const SEND = {
  request: { query: SendMessageDocument, variables: { conversationId: 'c1', postId: '1' } },
  result: {
    data: {
      sendMessage: {
        __typename: 'Message',
        id: 'm1',
        conversationId: 'c1',
        senderId: '1',
        type: 'post',
        body: null,
        createdAt: '2026-12-05T10:00:00Z',
        sharedPost: null,
      },
    },
  },
}

function renderSheet(
  mocks: unknown[] = [CONVERSATIONS],
  onOpenChange: (open: boolean) => void = vi.fn(),
) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <Toaster />
        <SharePostSheet postId="1" open onOpenChange={onOpenChange} />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
})

describe('SharePostSheet', () => {
  it('copies the post link and confirms with a toast', async () => {
    renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Copy link' }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/post\/1$/)))
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
  })

  it('sends the post to a chosen conversation and closes', async () => {
    const onOpenChange = vi.fn()
    renderSheet([CONVERSATIONS, SEND], onOpenChange)

    fireEvent.click(await screen.findByRole('button', { name: 'Maya' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(await screen.findByText('Sent to your messages')).toBeInTheDocument()
  })

  it('shows an empty state when there are no conversations', async () => {
    renderSheet([{
      request: { query: ConversationsDocument, variables: { first: 50 } },
      result: { data: { conversations: [] } },
    }])

    expect(await screen.findByText('No conversations yet.')).toBeInTheDocument()
  })
})
