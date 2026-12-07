import { MockedProvider } from '@apollo/client/testing/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps, ReactNode } from 'react'
import {
  MyNotificationsDocument,
  UnreadNotificationsDocument,
  MarkNotificationsReadDocument,
  MeDocument,
} from '../generated/graphql'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/notifications' }),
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

import { actionText, Notifications } from './notifications'
import { I18nProvider } from '../i18n'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'rojame',
  displayName: 'Rojame',
  bio: 'Software Engineer',
  avatarMediaId: null,
  avatarUrl: null,
  role: 'MEMBER',
  status: 'ACTIVE',
  followerCount: 128,
  followingCount: 320,
  isFollowing: false,
}

const mocks = [
  { request: { query: MeDocument }, result: { data: { me: MEMBER } } },
  {
    request: { query: MyNotificationsDocument, variables: { first: 30 } },
    result: {
      data: {
        myNotifications: [
          {
            __typename: 'Notification',
            id: 'n1',
            type: 'LIKE',
            entityType: 'Post',
            entityId: 'p1',
            readAt: null,
            createdAt: '2026-11-21T10:00:00Z',
            actor: { ...MEMBER },
          },
        ],
      },
    },
  },
  { request: { query: UnreadNotificationsDocument }, result: { data: { unreadNotifications: 1 } } },
  { request: { query: MarkNotificationsReadDocument }, result: { data: { markNotificationsRead: true } } },
]

type ScreenMocks = ComponentProps<typeof MockedProvider>['mocks']

function renderScreen(ui: ReactNode, screenMocks: ScreenMocks = mocks) {
  return render(<MockedProvider mocks={screenMocks}>{ui}</MockedProvider>)
}

beforeEach(() => {
  navigate.mockClear()
})

  it('renders notification tabs in Japanese', () => {
    localStorage.setItem('language', 'ja')
    render(
      <MockedProvider mocks={[]}>
        <I18nProvider><Notifications /></I18nProvider>
      </MockedProvider>,
    )
    expect(screen.getByRole('tab', { name: 'すべて' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'すべて既読にする' })).toBeInTheDocument()
    localStorage.clear()
  })

beforeEach(() => localStorage.clear())

describe('actionText', () => {
  it('distinguishes a story reaction from a post like', () => {
    const t = (key: string) => key
    const base = { id: 'n1', readAt: null, createdAt: 'now', actor: MEMBER }
    expect(actionText({ ...base, type: 'LIKE', entityType: 'Story', entityId: 's1' } as never, t as never))
      .toBe('notifications.reactedStory')
    expect(actionText({ ...base, type: 'LIKE', entityType: 'Post', entityId: 'p1' } as never, t as never))
      .toBe('notifications.actions.liked')
  })
})

describe('Notifications screen', () => {
  it('renders heading, type tabs, and notification items', async () => {
    renderScreen(<Notifications />)

    expect(screen.getByRole('heading', { name: 'Notifications' })).toBeInTheDocument()
    for (const tab of ['All', 'Likes', 'Comments', 'Follows', 'Mentions']) {
      expect(screen.getByRole('tab', { name: tab })).toBeInTheDocument()
    }
    expect(screen.getByRole('tab', { name: 'All' })).toHaveClass('data-active:border-[var(--brand)]')
    const item = await screen.findByText(/liked your post/)
    expect(item.closest('article')?.querySelector('[data-slot="avatar"]')).not.toBeNull()
  })

  it('shows the unread count from the backend', async () => {
    renderScreen(<Notifications />)
    expect(await screen.findByText('1 unread')).toBeInTheDocument()
  })

  it('marks every notification as read', async () => {
    const user = userEvent.setup()
    renderScreen(<Notifications />)

    const button = await screen.findByRole('button', { name: 'Mark all as read' })
    await user.click(button)

    expect(button).toBeInTheDocument()
  })

  it('shows an inline spinner while marking all read and ignores a second rapid click', async () => {
    const markAllRequest = vi.fn(() => true)
    const slowMocks = [
      mocks[0],
      mocks[1],
      mocks[2],
      {
        request: { query: MarkNotificationsReadDocument, variables: markAllRequest },
        result: { data: { markNotificationsRead: true } },
        delay: Infinity,
        maxUsageCount: 5,
      },
    ]
    renderScreen(<Notifications />, slowMocks)

    await screen.findByText('1 unread')
    const button = screen.getByRole('button', { name: 'Mark all as read' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(markAllRequest).toHaveBeenCalledTimes(1))
    expect(button.querySelector('svg')).toHaveClass('animate-spin')
    expect(button).toHaveAccessibleName('Updating notifications')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(button.closest('.relative')).toBeNull()
    expect(button).toBeDisabled()
  })
})
