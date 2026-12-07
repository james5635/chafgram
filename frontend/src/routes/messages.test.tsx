import { MockedProvider } from '@apollo/client/testing/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps, ReactNode } from 'react'
import {
  ConversationsDocument,
  MessagesDocument,
  MarkConversationReadDocument,
  SendMessageDocument,
  MeDocument,
} from '../generated/graphql'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/messages' }),
    useParams: () => ({ username: 'rojame' }),
    useNavigate: () => navigate,
    Link: ({
      to,
      params,
      children,
      activeProps: _activeProps,
      ...rest
    }: {
      to: string
      params?: Record<string, string>
      children: ReactNode
      activeProps?: unknown
      [key: string]: unknown
    }) => {
      let href = String(to)
      for (const [key, value] of Object.entries(params ?? {})) {
        href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
      }
      return <a href={href} {...rest}>{children}</a>
    },
  }
})

import { Messages } from './messages'
import { I18nProvider } from '../i18n'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'rojame',
  displayName: 'Rojame',
  bio: 'Software Engineer',
  avatarMediaId: null,
  role: 'MEMBER',
  status: 'ACTIVE',
  followerCount: 128,
  followingCount: 320,
  isFollowing: false,
}

const ME_MOCK = {
  request: { query: MeDocument },
  result: { data: { me: MEMBER } },
}

const CONVERSATIONS_MOCK = {
  request: { query: ConversationsDocument, variables: { first: 50 } },
  result: {
    data: {
      conversations: [
        { __typename: 'Conversation', id: 'c1', type: 'direct', title: 'Sokha', updatedAt: '2026-11-21T10:00:00Z' },
      ],
    },
  },
}

const MESSAGES_MOCK = {
  request: { query: MessagesDocument, variables: { conversationId: 'c1', first: 50 } },
  result: {
    data: {
      messages: [
        {
          __typename: 'Message',
          id: 'm1',
          conversationId: 'c1',
          senderId: '2',
          type: 'TEXT',
          body: 'Hey! How are you?',
          createdAt: '2026-11-21T10:00:00Z',
          media: [],
        },
      ],
    },
  },
}

const MESSAGES_WITH_STORY_MOCK = {
  request: { query: MessagesDocument, variables: { conversationId: 'c1', first: 50 } },
  result: {
    data: {
      messages: [
        {
          __typename: 'Message',
          id: 'm1',
          conversationId: 'c1',
          senderId: '2',
          type: 'TEXT',
          body: 'Hey! How are you?',
          createdAt: '2026-11-21T10:00:00Z',
          media: [],
        },
        {
          __typename: 'Message',
          id: 'm2',
          conversationId: 'c1',
          senderId: '1',
          type: 'STORY',
          body: '@maya Nice!',
          createdAt: '2026-11-21T10:05:00Z',
          media: [],
          sharedStory: {
            __typename: 'SharedStory',
            id: 's1',
            author: {
              __typename: 'Member',
              id: '2',
              username: 'maya',
              displayName: 'Maya',
              avatarMediaId: null,
              avatarUrl: null,
            },
            expired: false,
          },
        },
      ],
    },
  },
}

const MARK_READ_MOCK = {
  request: { query: MarkConversationReadDocument, variables: { id: 'c1' } },
  result: { data: { markConversationRead: true } },
}

const SEND_RESULT = {
  data: {
    sendMessage: {
      __typename: 'Message' as const,
      id: 'm2',
      conversationId: 'c1',
      senderId: '1',
      body: 'On my way',
      createdAt: '2026-11-21T10:05:00Z',
    },
  },
}

const SEND_MOCK = {
  request: { query: SendMessageDocument, variables: { conversationId: 'c1', body: 'On my way' } },
  result: SEND_RESULT,
}

const CONVERSATIONS_WITH_SECOND_MOCK = {
  request: { query: ConversationsDocument, variables: { first: 50 } },
  result: {
    data: {
      conversations: [
        { __typename: 'Conversation', id: 'c1', type: 'direct', title: 'Sokha', updatedAt: '2026-11-21T10:00:00Z' },
        { __typename: 'Conversation', id: 'c2', type: 'direct', title: 'Dara', updatedAt: '2026-11-21T11:00:00Z' },
      ],
    },
  },
}

const MESSAGES_C2_MOCK = {
  request: { query: MessagesDocument, variables: { conversationId: 'c2', first: 50 } },
  result: {
    data: {
      messages: [
        {
          __typename: 'Message',
          id: 'm3',
          conversationId: 'c2',
          senderId: '2',
          type: 'TEXT',
          body: 'Hi from Dara',
          createdAt: '2026-11-21T11:00:00Z',
          media: [],
        },
      ],
    },
  },
}

const MARK_READ_C2_MOCK = {
  request: { query: MarkConversationReadDocument, variables: { id: 'c2' } },
  result: { data: { markConversationRead: true } },
}

function mocks() {
  return [ME_MOCK, CONVERSATIONS_MOCK, MESSAGES_MOCK, MARK_READ_MOCK, SEND_MOCK]
}

type ScreenMocks = ComponentProps<typeof MockedProvider>['mocks']

function renderScreen(ui: ReactNode, screenMocks: ScreenMocks = mocks()) {
  return render(<MockedProvider mocks={screenMocks}>{ui}</MockedProvider>)
}

beforeEach(() => {
  navigate.mockClear()
})

  it('renders the composer and headings in Japanese', async () => {
    localStorage.setItem('language', 'ja')
    render(
      <MockedProvider mocks={[]}>
        <I18nProvider><Messages /></I18nProvider>
      </MockedProvider>,
    )
    expect(await screen.findByPlaceholderText('メッセージを入力...')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'メッセージ' })).toBeInTheDocument()
    localStorage.clear()
  })

beforeEach(() => localStorage.clear())

describe('Messages screen', () => {
  it('renders the two-pane layout with list and thread', async () => {
    renderScreen(<Messages />)

    expect(screen.getByRole('heading', { name: 'Messages' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Search conversations...')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Type a message...')).toBeInTheDocument()
    expect(await screen.findByText('Hey! How are you?')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="message-scroller"]')).not.toBeNull()
    expect(document.querySelector('[data-slot="bubble"]')).not.toBeNull()
  })

  it('fills the available screen space instead of a capped padded box', async () => {
    renderScreen(<Messages />)

    const heading = screen.getByRole('heading', { name: 'Messages' })
    expect(heading.closest('.page-wrap')).toBeNull()
    const panel = heading.closest('.island-shell')
    expect(panel).not.toBeNull()
    expect(panel).toHaveClass('flex-1')
    expect(panel).toHaveClass('min-h-0')
    expect(panel).not.toHaveClass('h-[70vh]')
    expect(panel!.parentElement).toHaveClass('h-[calc(100dvh-2.5rem)]')
    await screen.findByRole('list', { name: 'Conversations' })
  })

  it('lists conversations from the backend', async () => {
    renderScreen(<Messages />)

    const list = await screen.findByRole('list', { name: 'Conversations' })
    expect(await within(list).findByText('Sokha')).toBeInTheDocument()
  })

  it('shows the reply text with the shared story card', async () => {
    renderScreen(<Messages />, [ME_MOCK, CONVERSATIONS_MOCK, MESSAGES_WITH_STORY_MOCK, MARK_READ_MOCK])

    expect(await screen.findByText('@maya Nice!')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View story' })).toHaveAttribute('href', '/story/s1')
  })

  it('sends a message to the selected conversation', async () => {
    const user = userEvent.setup()
    renderScreen(<Messages />)

    const input = await screen.findByLabelText('Type a message')
    await user.type(input, 'On my way')
    await user.click(screen.getByRole('button', { name: 'Send message' }))

    expect(input).toHaveValue('')
  })

  it('shows Sending… while a send is pending and ignores a second rapid click', async () => {
    const sendRequest = vi.fn(() => true)
    const slowMocks = [
      ME_MOCK,
      CONVERSATIONS_MOCK,
      MESSAGES_MOCK,
      MARK_READ_MOCK,
      {
        request: { query: SendMessageDocument, variables: sendRequest },
        result: SEND_RESULT,
        delay: Infinity,
        maxUsageCount: 5,
      },
    ]
    const user = userEvent.setup()
    renderScreen(<Messages />, slowMocks)

    await screen.findByText('Hey! How are you?')
    const input = screen.getByLabelText('Type a message')
    await user.type(input, 'On my way')
    const sendButton = screen.getByRole('button', { name: 'Send message' })
    await waitFor(() => expect(sendButton).toBeEnabled())
    fireEvent.click(sendButton)
    fireEvent.click(sendButton)

    await waitFor(() => expect(sendRequest).toHaveBeenCalledTimes(1))
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Sending…')
    const region = sendButton.closest('[aria-busy="true"]')
    expect(region).toHaveClass('relative')
    expect(region).not.toContainElement(status)
    expect(status.closest('[aria-busy]')).toBeNull()
    expect(status.closest('[inert]')).toBeNull()
    const inertContent = sendButton.closest('[inert]')
    expect(inertContent).not.toBeNull()
    expect(inertContent).toContainElement(input)
    expect(inertContent).not.toContainElement(status)
    expect(sendButton).toBeDisabled()
    expect(input).toBeDisabled()
  })

  it('filters the conversation list by the search box', async () => {
    const user = userEvent.setup()
    renderScreen(<Messages />, [
      ME_MOCK,
      CONVERSATIONS_WITH_SECOND_MOCK,
      MESSAGES_MOCK,
      MARK_READ_MOCK,
    ])

    const list = await screen.findByRole('list', { name: 'Conversations' })
    expect(await within(list).findByText('Sokha')).toBeInTheDocument()
    expect(within(list).getByText('Dara')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Search conversations'), 'dara')

    expect(within(list).queryByText('Sokha')).not.toBeInTheDocument()
    expect(within(list).getByText('Dara')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Search conversations'))
    expect(within(list).getByText('Sokha')).toBeInTheDocument()
  })

  it('shows an empty state when no conversation matches the search', async () => {
    const user = userEvent.setup()
    renderScreen(<Messages />)

    const list = await screen.findByRole('list', { name: 'Conversations' })
    await within(list).findByText('Sokha')

    await user.type(screen.getByLabelText('Search conversations'), 'zzz')

    expect(within(list).getByText(/No conversations match/)).toBeInTheDocument()
  })

  it('redirects the legacy thread URL to /messages instead of rendering demo data', async () => {
    const { Route } = await import('./messages.$conversationId')
    const beforeLoad = (Route as unknown as { beforeLoad: (args: { params: { conversationId: string } }) => unknown }).beforeLoad

    let thrown: unknown
    try {
      beforeLoad({ params: { conversationId: 'c1' } })
    } catch (error) {
      thrown = error
    }

    const redirect = thrown as { options?: Record<string, unknown> }
    expect(JSON.stringify(redirect)).toContain('/messages')
    expect(redirect.options?.replace).toBe(true)
  })

  it('does not show an overlay when switching conversations marks one read', async () => {
    const markReadRequest = vi.fn(() => true)
    const user = userEvent.setup()
    renderScreen(<Messages />, [
      ME_MOCK,
      CONVERSATIONS_WITH_SECOND_MOCK,
      MESSAGES_MOCK,
      MARK_READ_MOCK,
      MESSAGES_C2_MOCK,
      {
        ...MARK_READ_C2_MOCK,
        request: { query: MarkConversationReadDocument, variables: markReadRequest },
        delay: Infinity,
        maxUsageCount: 5,
      },
    ])

    const list = await screen.findByRole('list', { name: 'Conversations' })
    await user.click(await within(list).findByRole('button', { name: /Dara/ }))

    expect(await screen.findByText('Hi from Dara')).toBeInTheDocument()
    await waitFor(() => expect(markReadRequest).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
  })
})
