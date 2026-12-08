import { MockedProvider } from '@apollo/client/testing/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configure, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  CreateCommentDocument,
  FileReportDocument,
  PostCommentsDocument,
  ReactToPostDocument,
  SavePostDocument,
  WatchFeedDocument,
} from '../generated/graphql'
import { Toaster } from '../components/ui/toast'
import { I18nProvider } from '../i18n'

// Several cases resolve multiple Apollo pages before an assertion; 1s flakes under load.
configure({ asyncUtilTimeout: 5000 })

const { navigate, params } = vi.hoisted(() => ({
  navigate: vi.fn(),
  params: { value: {} as Record<string, string> },
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/watch' }),
    useParams: () => params.value,
    useNavigate: () => navigate,
    useRouter: () => ({ history: { back: vi.fn() } }),
    useSearch: () => ({ q: '' }),
    Link: ({
      to,
      params: linkParams,
      search,
      children,
      ...rest
    }: {
      to: string
      params?: Record<string, string>
      search?: Record<string, string>
      children: ReactNode
      [key: string]: unknown
    }) => {
      let href = String(to)
      for (const [key, value] of Object.entries(linkParams ?? {})) {
        href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
      }
      if (search) href += `?${new URLSearchParams(search).toString()}`
      return (
        <a href={href} {...rest}>
          {children}
        </a>
      )
    },
  }
})

vi.mock('../hooks/useSessionGuard', () => ({
  useSessionGuard: () => ({ me: undefined, loading: false }),
}))

import { WatchRoute } from './watch'
import { WatchPostRoute } from './watch.$postId'

const ALICE = {
  __typename: 'Member' as const,
  id: 'u1',
  username: 'alice',
  displayName: 'Alice',
  avatarMediaId: null,
  avatarUrl: null,
  isFollowing: false,
  followerCount: 10,
  status: 'ACTIVE',
}
const BOB = { ...ALICE, id: 'u2', username: 'bob', displayName: 'Bob', isFollowing: true }

function videoPost(id: string, author: typeof ALICE, body: string) {
  return {
    __typename: 'Post' as const,
    id,
    type: 'VIDEO' as const,
    visibility: 'PUBLIC' as const,
    body,
    editedAt: null,
    createdAt: '2026-12-05T10:00:00Z',
    commentCount: 3,
    reactionCount: 45,
    myReaction: null,
    isSaved: false,
    mediaIds: [`m-${id}`],
    mediaUrls: [`https://cdn.test/${id}.mp4`],
    author,
  }
}

const P1 = videoPost('p1', ALICE, 'First short #demo @carol')
const P2 = videoPost('p2', BOB, 'Second short')

function feedMock(posts: unknown[], nextCursor: string | null, cursor: string | null = null) {
  return {
    request: { query: WatchFeedDocument, variables: { first: 10, cursor } },
    result: { data: { watchFeed: { posts, nextCursor } } },
  }
}

const baseMocks = [feedMock([P1, P2], null)]

function renderScreen(ui: ReactNode, mocks: unknown[] = baseMocks) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        {ui}
        <Toaster />
      </I18nProvider>
    </MockedProvider>,
  )
}

let playMock: ReturnType<typeof vi.fn>
let writeText: ReturnType<typeof vi.fn>

beforeEach(() => {
  navigate.mockClear()
  params.value = {}
  window.sessionStorage.clear()
  playMock = vi.fn().mockResolvedValue(undefined)
  window.HTMLMediaElement.prototype.play = playMock as unknown as typeof HTMLMediaElement.prototype.play
  window.HTMLMediaElement.prototype.pause = vi.fn()
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})

describe('Watch feed (/watch)', () => {
  it('renders inside the app shell', async () => {
    renderScreen(<WatchRoute />)

    expect(await screen.findByLabelText('Main navigation')).toBeInTheDocument()
  })

  it('renders the shorts from watchFeed, autoplays the first video muted and looping, and announces it', async () => {
    renderScreen(<WatchRoute />)

    expect(await screen.findByText('Video 1 of 2, by Alice')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Video 1 of 2, by Alice')

    const video = document.querySelector('video')
    expect(video).not.toBeNull()
    expect(video).toHaveAttribute('src', 'https://cdn.test/p1.mp4')
    expect(video).toHaveAttribute('loop')
    expect(video).toHaveAttribute('playsinline')
    expect(video).toHaveProperty('muted', true)
    await waitFor(() => expect(playMock).toHaveBeenCalled())

    // overlay: author handle, caption with tappable hashtag/mention, counts
    expect(screen.getByText('@alice')).toBeInTheDocument()
    const hashtag = screen.getByRole('link', { name: '#demo' })
    expect(hashtag).toHaveAttribute('href', '/search?q=%23demo')
    const mention = screen.getByRole('link', { name: '@carol' })
    expect(mention).toHaveAttribute('href', '/profile/carol')
    expect(screen.getAllByRole('button', { name: 'React' })[0]).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Comments' })[0]).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Share' })[0]).toBeInTheDocument()
    expect(screen.getAllByText('45').length).toBeGreaterThan(0)
    expect(screen.getAllByText('3').length).toBeGreaterThan(0)
  })

  it('navigates with ArrowDown and mouse wheel, and announces the new slide', async () => {
    renderScreen(<WatchRoute />)
    await screen.findByText('Video 1 of 2, by Alice')

    fireEvent.keyDown(document, { key: 'ArrowDown' })
    expect(await screen.findByText('Video 2 of 2, by Bob')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'ArrowUp' })
    expect(await screen.findByText('Video 1 of 2, by Alice')).toBeInTheDocument()

    const region = screen.getByRole('region', { name: 'Watch' })
    fireEvent.wheel(region, { deltaY: 120 })
    expect(await screen.findByText('Video 2 of 2, by Bob')).toBeInTheDocument()
  })

  it('restores the last watched position from sessionStorage', async () => {
    window.sessionStorage.setItem('chafgram:watch:lastPostId', 'p2')
    renderScreen(<WatchRoute />)
    expect(await screen.findByText('Video 2 of 2, by Bob')).toBeInTheDocument()
  })

  it('still shows the feed when the stored position no longer exists', async () => {
    window.sessionStorage.setItem('chafgram:watch:lastPostId', 'p-deleted')
    renderScreen(<WatchRoute />)
    expect(await screen.findByText('Video 1 of 2, by Alice')).toBeInTheDocument()
    expect(screen.queryByText('This video is not available in Watch.')).not.toBeInTheDocument()
  })

  it('double-tap likes the video optimistically and shows the heart burst', async () => {
    const mocks = [
      ...baseMocks,
      {
        request: { query: ReactToPostDocument, variables: { id: 'p1', type: 'LIKE' } },
        result: { data: { reactToPost: { __typename: 'ReactionSummary', count: 46, myReaction: 'LIKE' } } },
      },
    ]
    const { container } = renderScreen(<WatchRoute />, mocks)
    await screen.findByText('Video 1 of 2, by Alice')

    const video = document.querySelector('video') as HTMLElement
    fireEvent.click(video)
    fireEvent.click(video)

    expect(await screen.findByText('46')).toBeInTheDocument()
    expect(container.querySelector('.watch-heart-burst')).not.toBeNull()
  })

  it('opens the 6-type reaction picker and reacts with the chosen type', async () => {
    const mocks = [
      ...baseMocks,
      {
        request: { query: ReactToPostDocument, variables: { id: 'p1', type: 'LOVE' } },
        result: { data: { reactToPost: { __typename: 'ReactionSummary', count: 46, myReaction: 'LOVE' } } },
      },
    ]
    renderScreen(<WatchRoute />, mocks)
    await screen.findByText('Video 1 of 2, by Alice')

    fireEvent.click(screen.getAllByRole('button', { name: 'React' })[0])
    for (const label of ['Like', 'Love', 'Haha', 'Wow', 'Sad', 'Angry']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Love' }))
    expect(await screen.findByText('46')).toBeInTheDocument()
  })

  it('share copies the /watch/{postId} deep link', async () => {
    renderScreen(<WatchRoute />)
    await screen.findByText('Video 1 of 2, by Alice')

    fireEvent.click(screen.getAllByRole('button', { name: 'Share' })[0])
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/watch/p1`),
    )
  })

  it('opens the comments sheet and posts a comment optimistically', async () => {
    const mocks = [
      ...baseMocks,
      {
        request: { query: PostCommentsDocument, variables: { postId: 'p1', first: 50 } },
        result: {
          data: {
            postComments: [
              {
                __typename: 'Comment',
                id: 'c1',
                body: 'Nice!',
                createdAt: '2026-12-05T10:05:00Z',
                author: { __typename: 'Member', id: 'u2', username: 'bob', displayName: 'Bob', avatarUrl: null },
              },
            ],
          },
        },
      },
      {
        request: { query: CreateCommentDocument, variables: { postId: 'p1', body: 'Great' } },
        // Hold the response briefly so the optimistic row is what the assertion sees.
        delay: 500,
        result: {
          data: {
            createComment: {
              __typename: 'Comment',
              id: 'c9',
              postId: 'p1',
              body: 'Great',
              createdAt: '2026-12-05T10:06:00Z',
              author: { __typename: 'Member', id: 'me', username: 'me', displayName: 'You', avatarMediaId: null, avatarUrl: null },
              reactionCount: 0,
              myReaction: null,
            },
          },
        },
      },
    ]
    renderScreen(<WatchRoute />, mocks)
    await screen.findByText('Video 1 of 2, by Alice')

    fireEvent.click(screen.getAllByRole('button', { name: 'Comments' })[0])
    expect(await screen.findByText('Nice!')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Write a comment…'), { target: { value: 'Great' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    expect(await screen.findByText('Great', {}, { timeout: 3000 })).toBeInTheDocument()
  })

  it('long-press opens the more menu with save, copy link and report; save calls savePost', async () => {
    const mocks = [
      ...baseMocks,
      {
        request: { query: SavePostDocument, variables: { id: 'p1' } },
        result: { data: { savePost: true } },
      },
    ]
    renderScreen(<WatchRoute />, mocks)
    const video = (await screen.findByText('Video 1 of 2, by Alice'), document.querySelector('video')) as HTMLElement

    fireEvent.touchStart(video)
    expect(await screen.findByRole('menuitem', { name: /Save/ }, { timeout: 2000 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: /Save/ }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it('report dialog submits a fileReport for the post', async () => {
    const mocks = [
      ...baseMocks,
      {
        request: {
          query: FileReportDocument,
          variables: { targetType: 'POST', targetId: 'p1', reason: 'SPAM', details: null },
        },
        result: { data: { fileReport: { __typename: 'Report', id: 'r1', status: 'OPEN' } } },
      },
    ]
    renderScreen(<WatchRoute />, mocks)
    await screen.findByText('Video 1 of 2, by Alice')

    fireEvent.click(screen.getAllByRole('button', { name: 'More options' })[0])
    fireEvent.click(await screen.findByRole('menuitem', { name: /Report/ }))
    expect(await screen.findByText('Report this video')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Spam' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
    expect(await screen.findByText('Report submitted. Thank you.')).toBeInTheDocument()
  })

  it('shows the empty state when there are no shorts', async () => {
    renderScreen(<WatchRoute />, [feedMock([], null)])
    expect(await screen.findByText('No shorts yet')).toBeInTheDocument()
  })

  it('shows an error with retry when the feed fails', async () => {
    renderScreen(<WatchRoute />, [
      { request: { query: WatchFeedDocument, variables: { first: 10, cursor: null } }, error: new Error('boom') },
    ])
    expect(await screen.findByText(/Could not load videos/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('uses instant (reduced-motion-safe) scrolling classes on the snap container', async () => {
    renderScreen(<WatchRoute />)
    await screen.findByText('Video 1 of 2, by Alice')
    expect(screen.getByRole('region', { name: 'Watch' })).toHaveClass('motion-reduce:scroll-auto')
  })
})

describe('Watch deep link (/watch/$postId)', () => {
  it('opens the feed scrolled to the linked video', async () => {
    params.value = { postId: 'p2' }
    renderScreen(<WatchPostRoute />)
    expect(await screen.findByText('Video 2 of 2, by Bob')).toBeInTheDocument()
  })

  it('fetches the next page until the deep-linked video is found', async () => {
    params.value = { postId: 'p2' }
    const mocks = [
      feedMock([P1], 'c1'),
      feedMock([P1, P2], null, 'c1'),
    ]
    renderScreen(<WatchPostRoute />, mocks)
    expect(await screen.findByText('Video 2 of 2, by Bob')).toBeInTheDocument()
  })

  it('shows a not-available state when the post is not in the shorts feed', async () => {
    params.value = { postId: 'pX' }
    renderScreen(<WatchPostRoute />)
    expect(await screen.findByText('This video is not available in Watch.')).toBeInTheDocument()
  })
})
