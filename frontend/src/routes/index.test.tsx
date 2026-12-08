import { MockedProvider } from '@apollo/client/testing/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { CreatePostDocument, FollowingFeedDocument, MeDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/' }),
    useNavigate: () => navigate,
    Link: ({
      to,
      params,
      children,
      ...rest
    }: {
      to: string
      params?: Record<string, string>
      children: ReactNode
      [key: string]: unknown
    }) => {
      let href = String(to)
      for (const [key, value] of Object.entries(params ?? {})) {
        href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
      }
      return (
        <a href={href} {...rest}>
          {children}
        </a>
      )
    },
  }
})

vi.mock('@/lib/media-upload-client', () => ({ uploadMedia: vi.fn() }))

import { Home } from './index'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'rojame',
  displayName: 'Rojame',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  role: 'MEMBER',
  status: 'ACTIVE',
  followerCount: 1,
  followingCount: 2,
  isFollowing: false,
}

const POST = {
  __typename: 'Post' as const,
  id: 'p1',
  type: 'NOTE' as const,
  visibility: 'PUBLIC' as const,
  body: 'Keep going!',
  editedAt: null,
  createdAt: '2026-11-21T10:00:00Z',
  commentCount: 8,
  reactionCount: 45,
  myReaction: null,
  isSaved: false,
  mediaIds: [],
  mediaUrls: [],
  author: { ...MEMBER },
}

const ME_MOCK = {
  request: { query: MeDocument },
  result: { data: { me: MEMBER } },
}

const FEED_MOCK = {
  request: { query: FollowingFeedDocument, variables: { first: 20 } },
  result: { data: { followingFeed: { posts: [POST], nextCursor: null } } },
}

const CREATE_POST_MOCK = {
  request: {
    query: CreatePostDocument,
    variables: { type: 'NOTE', body: 'Modal post', mediaIds: null, visibility: 'PUBLIC' },
  },
  result: {
    data: {
      createPost: {
        __typename: 'Post' as const,
        id: 'p2',
        type: 'NOTE',
        body: 'Modal post',
        createdAt: '2026-11-21T11:00:00Z',
        author: { __typename: 'Member' as const, id: '1', username: 'rojame', displayName: 'Rojame' },
      },
    },
  },
}

const CREATE_POST_PRIVATE_MOCK = {
  ...CREATE_POST_MOCK,
  request: {
    query: CreatePostDocument,
    variables: { type: 'NOTE', body: 'Modal post', mediaIds: null, visibility: 'PRIVATE' },
  },
}

// The createPost mutation refetches FollowingFeed, so the feed mock is served twice.
function renderHome() {
  return render(
    <MockedProvider mocks={[ME_MOCK, FEED_MOCK, CREATE_POST_MOCK, CREATE_POST_PRIVATE_MOCK, FEED_MOCK, FEED_MOCK]}>
      <Home />
    </MockedProvider>,
  )
}

beforeEach(() => {
  navigate.mockClear()
  localStorage.clear()
})

describe('Home', () => {
  it('renders no shell while me is pending', () => {
    window.localStorage.setItem('chafgram.viewer', JSON.stringify({ username: 'noface', displayName: 'No Face' }))
    render(
      <MockedProvider mocks={[FEED_MOCK]}>
        <Home />
      </MockedProvider>,
    )

    expect(screen.queryByLabelText('Main navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /No Face/ })).not.toBeInTheDocument()
  })

  it('keeps the feed content near the top edge', async () => {
    renderHome()
    await screen.findByRole('button', { name: /What's on your mind\?/ })
    expect(document.querySelector('.page-wrap')?.parentElement).toHaveClass('pt-1')
  })

  it('puts the composer above the stories tray', async () => {
    renderHome()

    const composer = await screen.findByRole('button', { name: /What's on your mind\?/ })
    const tray = await screen.findByLabelText('Stories')

    expect(composer.compareDocumentPosition(tray) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the prompt card instead of an inline composer, and renders the feed', async () => {
    renderHome()

    const card = await screen.findByRole('button', { name: /What's on your mind\?/ })
    expect(card).toHaveAttribute('aria-haspopup', 'dialog')
    expect(screen.queryByRole('button', { name: 'Post' })).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText("What's on your mind?")).not.toBeInTheDocument()
    expect(await screen.findByText('Keep going!')).toBeInTheDocument()
  })

  it('opens the composer modal from the card and publishes from it', async () => {
    renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /What's on your mind\?/ }))
    const dialog = screen.getByRole('dialog', { name: 'Create post' })
    const textarea = screen.getByPlaceholderText("What's on your mind?")
    expect(dialog).toContainElement(textarea)

    fireEvent.input(textarea, { target: { value: 'Modal post' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 })
  }, 10000)

  it('stays on the feed after publishing without showing a success message', async () => {
    renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /What's on your mind\?/ }))
    fireEvent.input(screen.getByPlaceholderText("What's on your mind?"), {
      target: { value: 'Modal post' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 })
    // The stories tray keeps an empty live region mounted for busy announcements.
    expect(screen.queryByRole('status')?.textContent ?? '').toBe('')
    expect(navigate).not.toHaveBeenCalled()
    expect(await screen.findByText('Keep going!')).toBeInTheDocument()
  }, 10000)

  it('publishes a private post from the home composer', async () => {
    renderHome()

    fireEvent.click(await screen.findByRole('button', { name: /What's on your mind\?/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Private' }))
    fireEvent.input(screen.getByPlaceholderText("What's on your mind?"), {
      target: { value: 'Modal post' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 3000 })
    expect(navigate).not.toHaveBeenCalled()
  })

  it('keeps the modal open when publishing fails', async () => {
    render(
      <MockedProvider
        mocks={[
          ME_MOCK,
          FEED_MOCK,
          {
            request: {
              query: CreatePostDocument,
              variables: { type: 'NOTE', body: 'Modal post', mediaIds: null, visibility: 'PUBLIC' },
            },
            error: new Error('validation failed'),
          },
        ]}
      >
        <Home />
      </MockedProvider>,
    )

    fireEvent.click(await screen.findByRole('button', { name: /What's on your mind\?/ }))
    fireEvent.input(screen.getByPlaceholderText("What's on your mind?"), {
      target: { value: 'Modal post' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    // The error surfaces inside the modal (the page behind the dialog is inert).
    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Create post' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText("What's on your mind?")).toHaveValue('Modal post')
  }, 10000)

  it('shows the empty feed in Japanese', async () => {
    localStorage.setItem('language', 'ja')
    render(
      <MockedProvider mocks={[
        ME_MOCK, ME_MOCK,
        { request: { query: FollowingFeedDocument, variables: { first: 20 } }, result: { data: { followingFeed: { posts: [], nextCursor: null } } } },
      ]}>
        <I18nProvider><Home /></I18nProvider>
      </MockedProvider>,
    )

    expect(await screen.findByText('まだ投稿はありません')).toBeInTheDocument()
  })
})
