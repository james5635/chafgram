import { ApolloLink, gql, Observable } from '@apollo/client'
import type { TypedDocumentNode } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
const { refreshMediaUrl } = vi.hoisted(() => ({ refreshMediaUrl: vi.fn() }))
vi.mock('@/lib/media-server', () => ({ refreshMediaUrl }))
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  CreateCommentDocument,
  DeletePostDocument,
  MeDocument,
  PostCommentsDocument,
  ReactToPostDocument,
  UnreactToPostDocument,
} from '@/generated/graphql'
import PostCard from './PostCard'
import { I18nProvider } from '../i18n'

// TanStack Router's Link requires router context; mock it as a plain anchor
// so PostCard can be tested in isolation.
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({ to, params, children }: Record<string, any>) => {
      let href = String(to)
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
        }
      }
      return <a href={href}>{children}</a>
    },
  }
})

const post = {
  id: '1',
  author: { name: 'Dara', username: 'dara', initials: 'DR' },
  createdAt: '2h ago',
  body: 'A beautiful day to build something great! 🚀',
  media: [{ url: 'https://example.com/img.jpg', alt: 'Mountain landscape', kind: 'IMAGE' as const }],
  reactions: { count: 248, myReaction: null },
  comments: 32,
  shares: 12,
}

function renderPostCard(ui: ReactNode) {
  return render(<MockedProvider mocks={[]}>{ui}</MockedProvider>)
}

/**
 * A link that holds the named operations open until `release()` is called, so
 * tests can inspect the running overlay/counts mid-request. `immediate`
 * operations resolve right away; anything else resolves with empty data.
 */
function gatedLink(
  results: Record<string, Record<string, unknown>>,
  immediate: Record<string, Record<string, unknown>> = {},
) {
  const calls: string[] = []
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const link = new ApolloLink((operation) => {
    const name = operation.operationName ?? ''
    calls.push(name)
    return new Observable((observer) => {
      if (!(name in results)) {
        observer.next({ data: immediate[name] ?? {} })
        observer.complete()
        return
      }
      void gate.then(() => {
        observer.next({ data: results[name] })
        observer.complete()
      })
    })
  })
  return { link, calls, release }
}

beforeEach(() => localStorage.clear())

describe('PostCard', () => {
  it('renders a public post with a public label', () => {
    renderPostCard(<PostCard post={{ ...post, visibility: 'PUBLIC' }} />)
    expect(screen.getByText('2h ago · public')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="card"]')).not.toBeNull()
  })

  it('renders a private post with a private label', () => {
    renderPostCard(<PostCard post={{ ...post, visibility: 'PRIVATE' }} />)
    expect(screen.getByText('2h ago · private')).toBeInTheDocument()
  })

  it('renders author, body, and engagement counts', () => {
    renderPostCard(<PostCard post={post} />)

    expect(screen.getByText('Dara')).toBeInTheDocument()
    expect(
      screen.getByText('A beautiful day to build something great! 🚀')
    ).toBeInTheDocument()
    expect(screen.getByText('248')).toBeInTheDocument()
    expect(screen.getByText('32 comments')).toBeInTheDocument()
    expect(screen.getByText('12 shares')).toBeInTheDocument()
  })

  it('shows one heart reaction icon and no duplicate thumbs-up', () => {
    renderPostCard(<PostCard post={post} />)

    const reactionGroup = screen.getByText('248').parentElement
    expect(reactionGroup).not.toBeNull()
    expect(reactionGroup?.querySelector('.lucide-thumbs-up')).toBeNull()
    expect(reactionGroup?.querySelectorAll('.lucide-heart')).toHaveLength(1)
  })

  it('puts the like count on the left and comment/share counts on the right', () => {
    renderPostCard(<PostCard post={post} />)

    const likeGroup = screen.getByText('248').parentElement
    const detailsGroup = screen.getByText('32 comments').parentElement
    expect(detailsGroup).toBe(screen.getByText('12 shares').parentElement)
    expect(likeGroup?.parentElement).toBe(detailsGroup?.parentElement)
    expect(detailsGroup?.previousElementSibling).toBe(likeGroup)
    expect(likeGroup?.parentElement).toHaveClass('justify-between')
  })

  it('renders the media image with alt text', () => {
    renderPostCard(<PostCard post={post} />)

    expect(screen.getByAltText('Mountain landscape')).toBeInTheDocument()
  })

  it('refreshes an expired signed image URL once and swaps src', async () => {
    refreshMediaUrl.mockReset()
    refreshMediaUrl.mockResolvedValue({
      url: '/api/media/9?exp=fresh&sig=new',
      expiresAt: '2026-11-27T12:00:00Z',
    })

    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: 'refresh-image',
          media: [
            {
              id: '9',
              url: '/api/media/9?exp=old&sig=old',
              alt: 'Expiring image',
              kind: 'IMAGE' as const,
            },
          ],
        }}
      />,
    )

    fireEvent.error(screen.getByAltText('Expiring image'))

    await waitFor(() =>
      expect(refreshMediaUrl).toHaveBeenCalledWith({ data: { mediaId: '9' } }),
    )
    await waitFor(() =>
      expect(screen.getByAltText('Expiring image')).toHaveAttribute(
        'src',
        '/api/media/9?exp=fresh&sig=new',
      ),
    )

    // A second failure must not trigger a second refresh or revert the src.
    fireEvent.error(screen.getByAltText('Expiring image'))
    expect(refreshMediaUrl).toHaveBeenCalledTimes(1)
    expect(screen.getByAltText('Expiring image')).toHaveAttribute(
      'src',
      '/api/media/9?exp=fresh&sig=new',
    )
  })

  it('refreshes an expired signed video URL once', async () => {
    refreshMediaUrl.mockReset()
    refreshMediaUrl.mockResolvedValue({
      url: '/api/media/10?exp=fresh&sig=new',
      expiresAt: '2026-11-27T12:00:00Z',
    })

    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: 'refresh-video',
          media: [
            {
              id: '10',
              url: '/api/media/10?exp=old&sig=old',
              alt: 'Expiring video',
              kind: 'VIDEO' as const,
            },
          ],
        }}
      />,
    )

    fireEvent.error(screen.getByLabelText('Expiring video'))

    await waitFor(() =>
      expect(refreshMediaUrl).toHaveBeenCalledWith({ data: { mediaId: '10' } }),
    )
    await waitFor(() =>
      expect(screen.getByLabelText('Expiring video')).toHaveAttribute(
        'src',
        '/api/media/10?exp=fresh&sig=new',
      ),
    )
  })

  it('renders a video attachment with native controls', () => {
    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: 'video-1',
          media: [{ url: '/api/media/9', alt: 'Post video', kind: 'VIDEO' as const }],
        }}
      />,
    )

    const video = screen.getByLabelText('Post video')
    expect(video.tagName).toBe('VIDEO')
    expect(video).toHaveAttribute('src', '/api/media/9')
    expect(video).toHaveProperty('controls', true)
  })

  it('links the author name to their profile with interpolated username', () => {
    renderPostCard(<PostCard post={post} />)

    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/profile/dara')
  })

  it('renders Like, Comment, Share and Save actions', () => {
    renderPostCard(<PostCard post={post} />)

    for (const label of ['Like', 'Comment', 'Share']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
    // Save is an icon-only button, check for aria-label
    expect(screen.getByLabelText('Save')).toBeInTheDocument()
  })

  it('opens a lightbox with all images from the post thumbnail', () => {
    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: 'multi-image',
          media: [
            { url: '/api/media/a', alt: 'First photo', kind: 'IMAGE' as const },
            { url: '/api/media/b', alt: 'Second photo', kind: 'IMAGE' as const },
          ],
        }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Preview First photo' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('img', { name: 'First photo' })).toHaveAttribute('src', '/api/media/a')
    expect(within(dialog).getByText('1 / 2')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Next image' }))
    expect(within(dialog).getByRole('img', { name: 'Second photo' })).toHaveAttribute('src', '/api/media/b')
  })

  it('does not render an image preview button for video posts', () => {
    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: 'video-no-preview',
          media: [{ url: '/api/media/9', alt: 'Post video', kind: 'VIDEO' as const }],
        }}
      />,
    )

    expect(screen.getByLabelText('Post video').tagName).toBe('VIDEO')
    expect(screen.queryByRole('button', { name: /Preview/ })).not.toBeInTheDocument()
  })

  it('uses the refreshed URL in the lightbox', async () => {
    refreshMediaUrl.mockReset()
    refreshMediaUrl.mockResolvedValue({
      url: '/api/media/9?exp=fresh&sig=new',
      expiresAt: '2026-11-27T12:00:00Z',
    })

    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: 'refresh-lightbox',
          media: [
            {
              id: '9',
              url: '/api/media/9?exp=old&sig=old',
              alt: 'Expiring image',
              kind: 'IMAGE' as const,
            },
          ],
        }}
      />,
    )

    fireEvent.error(screen.getByAltText('Expiring image'))
    await waitFor(() =>
      expect(screen.getByAltText('Expiring image')).toHaveAttribute(
        'src',
        '/api/media/9?exp=fresh&sig=new',
      ),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Preview Expiring image' }))
    expect(
      within(screen.getByRole('dialog')).getByRole('img', { name: 'Expiring image' }),
    ).toHaveAttribute('src', '/api/media/9?exp=fresh&sig=new')
  })

  it('refreshes an expired URL for a secondary lightbox image', async () => {
    refreshMediaUrl.mockReset()
    refreshMediaUrl.mockResolvedValue({
      url: '/api/media/b?exp=fresh&sig=new',
      expiresAt: '2026-11-27T12:00:00Z',
    })

    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: 'refresh-secondary-lightbox',
          media: [
            { id: 'a', url: '/api/media/a?exp=old&sig=old', alt: 'First photo', kind: 'IMAGE' as const },
            { id: 'b', url: '/api/media/b?exp=old&sig=old', alt: 'Second photo', kind: 'IMAGE' as const },
          ],
        }}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Preview First photo' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next image' }))
    fireEvent.error(within(dialog).getByRole('img', { name: 'Second photo' }))

    await waitFor(() =>
      expect(refreshMediaUrl).toHaveBeenCalledWith({ data: { mediaId: 'b' } }),
    )
    await waitFor(() =>
      expect(within(dialog).getByRole('img', { name: 'Second photo' })).toHaveAttribute(
        'src',
        '/api/media/b?exp=fresh&sig=new',
      ),
    )
  })

  it('renders every image in a two-column grid', () => {
    const media = [
      { id: 'a', url: '/api/media/a', alt: 'First photo', kind: 'IMAGE' as const },
      { id: 'b', url: '/api/media/b', alt: 'Second photo', kind: 'IMAGE' as const },
      { id: 'c', url: '/api/media/c', alt: 'Third photo', kind: 'IMAGE' as const },
    ]
    renderPostCard(<PostCard post={{ ...post, id: 'grid-3', media }} />)

    const buttons = media.map((item) =>
      screen.getByRole('button', { name: `Preview ${item.alt}` }),
    )
    expect(buttons).toHaveLength(3)
    buttons.forEach((button, index) => {
      expect(within(button).getByRole('img', { name: media[index].alt })).toHaveAttribute(
        'src',
        media[index].url,
      )
    })
    expect(buttons[0].parentElement?.parentElement).toHaveClass('grid', 'grid-cols-2')
  })

  it('opens the lightbox at the clicked image', () => {
    const media = [
      { id: 'a', url: '/api/media/a', alt: 'First photo', kind: 'IMAGE' as const },
      { id: 'b', url: '/api/media/b', alt: 'Second photo', kind: 'IMAGE' as const },
      { id: 'c', url: '/api/media/c', alt: 'Third photo', kind: 'IMAGE' as const },
    ]
    renderPostCard(<PostCard post={{ ...post, id: 'grid-click', media }} />)

    fireEvent.click(screen.getByRole('button', { name: 'Preview Second photo' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('2 / 3')).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Second photo' })).toBeInTheDocument()
  })

  it('renders all ten images without a cap', () => {
    const media = Array.from({ length: 10 }, (_, index) => ({
      id: `image-${index}`,
      url: `/api/media/image-${index}`,
      alt: `Photo ${index + 1}`,
      kind: 'IMAGE' as const,
    }))
    renderPostCard(<PostCard post={{ ...post, id: 'grid-10', media }} />)

    expect(screen.getAllByRole('button', { name: /^Preview Photo / })).toHaveLength(10)
  })

  it('refreshes the URL for a later thumbnail', async () => {
    refreshMediaUrl.mockReset()
    refreshMediaUrl.mockResolvedValue({
      url: '/api/media/c?exp=fresh&sig=new',
      expiresAt: '2026-11-27T12:00:00Z',
    })
    const media = [
      { id: 'a', url: '/api/media/a', alt: 'First photo', kind: 'IMAGE' as const },
      { id: 'b', url: '/api/media/b', alt: 'Second photo', kind: 'IMAGE' as const },
      { id: 'c', url: '/api/media/c?exp=old&sig=old', alt: 'Third photo', kind: 'IMAGE' as const },
    ]
    renderPostCard(<PostCard post={{ ...post, id: 'grid-refresh', media }} />)

    fireEvent.error(screen.getByAltText('Third photo'))

    await waitFor(() =>
      expect(refreshMediaUrl).toHaveBeenCalledWith({ data: { mediaId: 'c' } }),
    )
    await waitFor(() =>
      expect(screen.getByAltText('Third photo')).toHaveAttribute(
        'src',
        '/api/media/c?exp=fresh&sig=new',
      ),
    )
  })

  it('renders a post with no media', () => {
    renderPostCard(
      <PostCard
        post={{
          ...post,
          id: '2',
          media: [],
        }}
      />
    )

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('A beautiful day to build something great! 🚀')).toBeInTheDocument()
  })
})

// Feed props come from the Apollo cache, like in the real home screen. These
// tests catch stale counts and mutation/cache mismatches that a static prop
// would hide.
interface TestFeedData {
  followingFeed: {
    posts: Array<{
      id: string
      reactionCount: number
      commentCount: number
      myReaction: string | null
    }>
  }
}

// Apollo 4's gql template returns an untyped DocumentNode, so give the test
// query a typed document to keep useQuery's data shape checked.
const TEST_FEED = gql`
  query TestFeed($first: Int!) {
    followingFeed(first: $first) {
      posts {
        id
        reactionCount
        commentCount
        myReaction
      }
    }
  }
` as TypedDocumentNode<TestFeedData, { first: number }>

function feedMock(myReaction: string | null, reactionCount: number, commentCount = 32) {
  return {
    request: { query: TEST_FEED, variables: { first: 20 } },
    result: {
      data: {
        followingFeed: {
          __typename: 'FeedPage',
          posts: [
            {
              __typename: 'Post',
              id: '1',
              reactionCount,
              commentCount,
              myReaction,
            },
          ],
        },
      },
    },
  }
}

function FeedPostCard() {
  const { data } = useQuery(TEST_FEED, { variables: { first: 20 } })
  const feedPost = data?.followingFeed?.posts?.[0]
  if (!feedPost) return <p>Loading feed</p>

  return (
    <PostCard
      post={{
        id: feedPost.id,
        author: { name: 'Dara', username: 'dara', initials: 'DR' },
        createdAt: '2h ago',
        body: 'A beautiful day to build something great! 🚀',
        reactions: { count: feedPost.reactionCount, myReaction: feedPost.myReaction },
        comments: feedPost.commentCount,
        shares: 12,
      }}
    />
  )
}

const author = {
  __typename: 'Member',
  id: '2',
  username: 'dara',
  displayName: 'Dara',
  avatarMediaId: null,
  avatarUrl: null,
}

describe('PostCard avatar', () => {
  it('renders the author image when the author has a signed avatar url', () => {
    const { container } = renderPostCard(
      <I18nProvider>
        <PostCard
          post={{ ...post, author: { ...post.author, avatar: '/api/media/42?exp=1&uid=1&sig=abc' } }}
        />
      </I18nProvider>,
    )

    const image = container.querySelector('img[src="/api/media/42?exp=1&uid=1&sig=abc"]')
    expect(image).not.toBeNull()
    expect(image).toHaveAttribute('alt', 'Dara')
  })

  it('falls back to the initials when the author has no avatar url', () => {
    const { container } = renderPostCard(
      <I18nProvider>
        <PostCard post={post} />
      </I18nProvider>,
    )

    expect(container.querySelector('img[alt="Dara"]')).toBeNull()
    expect(container.querySelector('[data-slot="avatar-fallback"]')).toHaveTextContent('D')
  })
})

describe('PostCard engagement', () => {
  it('unlikes a post when the liked button is clicked again', async () => {
    render(
      <MockedProvider
        mocks={[
          feedMock('LIKE', 249),
          {
            request: { query: UnreactToPostDocument, variables: { id: '1' } },
            result: { data: { unreactToPost: true } },
          },
        ]}
      >
        <FeedPostCard />
      </MockedProvider>,
    )

    const unlike = await screen.findByLabelText('Unlike')
    expect(screen.getByText('249')).toBeInTheDocument()

    fireEvent.click(unlike)

    expect(await screen.findByLabelText('Like')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('248')).toBeInTheDocument())
  })

  it('likes an unreacted post and updates the cached count', async () => {
    render(
      <MockedProvider
        mocks={[
          feedMock(null, 248),
          {
            request: { query: ReactToPostDocument, variables: { id: '1', type: 'LIKE' } },
            result: {
              data: {
                reactToPost: {
                  __typename: 'ReactionSummary',
                  count: 249,
                  myReaction: 'LIKE',
                },
              },
            },
          },
        ]}
      >
        <FeedPostCard />
      </MockedProvider>,
    )

    const like = await screen.findByLabelText('Like')
    fireEvent.click(like)

    expect(await screen.findByLabelText('Unlike')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('249')).toBeInTheDocument())
  })

  it('shows the comment thread and a newly posted comment', async () => {
    render(
      <MockedProvider
        mocks={[
          feedMock(null, 248, 32),
          {
            request: { query: PostCommentsDocument, variables: { postId: '1', first: 50 } },
            result: {
              data: {
                postComments: [
                  {
                    __typename: 'Comment',
                    id: 'c1',
                    body: 'Nice work',
                    createdAt: '2026-11-25T10:00:00Z',
                    author,
                  },
                ],
              },
            },
          },
          {
            request: {
              query: CreateCommentDocument,
              variables: { postId: '1', body: 'Looks good' },
            },
            result: {
              data: {
                createComment: {
                  __typename: 'Comment',
                  id: 'c2',
                  postId: '1',
                  body: 'Looks good',
                  createdAt: '2026-11-25T11:00:00Z',
                  author,
                  reactionCount: 0,
                  myReaction: null,
                },
              },
            },
          },
        ]}
      >
        <FeedPostCard />
      </MockedProvider>,
    )

    fireEvent.click(await screen.findByLabelText('Comment'))

    expect(await screen.findByText('Nice work')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Write a comment…'), {
      target: { value: 'Looks good' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    // The composer closes only after the mutation has resolved, which avoids
    // asserting against the transient optimistic cache layer.
    await waitFor(() =>
      expect(screen.queryByPlaceholderText('Write a comment…')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Looks good')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('33 comments')).toBeInTheDocument())
  })
})

describe('PostCard optimistic actions', () => {
  it('updates Like immediately without showing an overlay while the reaction is pending', async () => {
    const { link, calls, release } = gatedLink({
      ReactToPost: {
        reactToPost: {
          __typename: 'ReactionSummary',
          count: 249,
          myReaction: 'LIKE',
        },
      },
    })
    render(
      <MockedProvider link={link} mocks={[]}>
        <PostCard post={post} />
      </MockedProvider>,
    )

    const like = screen.getByLabelText('Like')
    fireEvent.click(like)

    expect(screen.getByLabelText('Unlike')).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(calls.filter((name) => name === 'ReactToPost')).toHaveLength(1)
    expect(screen.queryByText('Updating…')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Unlike')).toBeDisabled()

    expect(calls.filter((name) => name === 'ReactToPost')).toHaveLength(1)

    release()
    await waitFor(() => expect(screen.getByLabelText('Unlike')).toBeEnabled())
  })

  it('adds a comment immediately without showing an overlay while the mutation is pending', async () => {
    const { link, calls, release } = gatedLink({
      CreateComment: {
        createComment: {
          __typename: 'Comment',
          id: 'c2',
          postId: '1',
          body: 'Looks good',
          createdAt: '2026-11-25T11:00:00Z',
          author: {
            __typename: 'Member',
            id: 'me',
            username: 'me',
            displayName: 'You',
            avatarMediaId: null,
            avatarUrl: null,
          },
          reactionCount: 0,
          myReaction: null,
        },
      },
    }, { PostComments: { postComments: [] } })
    render(
      <MockedProvider link={link} mocks={[]}>
        <PostCard post={post} />
      </MockedProvider>,
    )

    fireEvent.click(screen.getByLabelText('Comment'))
    const input = screen.getByPlaceholderText('Write a comment…')
    fireEvent.change(input, { target: { value: 'Looks good' } })
    const submit = screen.getByRole('button', { name: 'Post' })
    fireEvent.click(submit)

    expect(await screen.findByText('Looks good')).toBeInTheDocument()
    expect(calls.filter((name) => name === 'CreateComment')).toHaveLength(1)
    expect(submit).toBeDisabled()
    expect(input).toBeDisabled()
    expect(screen.queryByText('Saving…')).not.toBeInTheDocument()

    release()
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
    await waitFor(() =>
      expect(screen.queryByPlaceholderText('Write a comment…')).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Looks good')).toBeInTheDocument()
  })

  it('shows the optimistic comment even while the comment query is still loading', async () => {
    const { link, release } = gatedLink({
      PostComments: { postComments: [] },
        CreateComment: {
          createComment: {
            __typename: 'Comment',
            id: 'c3',
            postId: '1',
            body: 'Looks good',
            createdAt: '2026-11-25T11:00:00Z',
            author,
            reactionCount: 0,
            myReaction: null,
          },
        },
    })
    render(
      <MockedProvider link={link} mocks={[]}>
        <PostCard post={post} />
      </MockedProvider>,
    )

    fireEvent.click(screen.getByLabelText('Comment'))
    expect(await screen.findByLabelText('Loading comments')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Write a comment…'), {
      target: { value: 'Looks good' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(await screen.findByText('Looks good')).toBeInTheDocument()
    release()
  })

  it('shows a skeleton while the comment query is loading', async () => {
    const { link, calls, release } = gatedLink({ PostComments: { postComments: [] } })
    render(
      <MockedProvider link={link} mocks={[]}>
        <PostCard post={post} />
      </MockedProvider>,
    )

    fireEvent.click(screen.getByLabelText('Comment'))

    expect(await screen.findByLabelText('Loading comments')).toBeInTheDocument()
    expect(screen.getByLabelText('Loading comments')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('status')).toHaveAccessibleName('Loading comments')
    expect(calls.filter((name) => name === 'PostComments')).toHaveLength(1)

    release()
    await waitFor(() => expect(screen.queryByLabelText('Loading comments')).not.toBeInTheDocument())
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders post actions in Japanese', () => {
    localStorage.setItem('language', 'ja')
    render(
      <MockedProvider mocks={[]}>
        <I18nProvider><PostCard post={post} /></I18nProvider>
      </MockedProvider>,
    )
    expect(screen.getByRole('button', { name: 'いいね' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'コメント' })).toBeInTheDocument()
  })
})

describe('PostCard replies', () => {
  const alice = { __typename: 'Member' as const, id: 'a1', username: 'alice', displayName: 'Alice', avatarUrl: null }
  const bob = { __typename: 'Member' as const, id: 'a2', username: 'bob', displayName: 'Bob', avatarUrl: null }

  function commentsMock(comments: unknown[]) {
    return {
      request: { query: PostCommentsDocument, variables: { postId: '1', first: 50 } },
      result: { data: { postComments: comments } },
    }
  }

  const topLevel = {
    __typename: 'Comment',
    id: 'c1',
    body: 'Top level',
    parentId: null,
    createdAt: '2026-11-25T10:00:00Z',
    author: alice,
  }

  it('shows Reply only on top-level comments', async () => {
    render(
      <MockedProvider
        mocks={[
          feedMock(null, 248, 2),
          commentsMock([
            topLevel,
            { __typename: 'Comment', id: 'c2', body: 'A reply', parentId: 'c1', createdAt: '2026-11-25T10:05:00Z', author: bob },
          ]),
        ]}
      >
        <FeedPostCard />
      </MockedProvider>,
    )

    fireEvent.click(await screen.findByLabelText('Comment'))

    expect(await screen.findByRole('button', { name: 'Reply to Alice' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reply to Bob' })).not.toBeInTheDocument()
  })

  it('sends parentId and renders the reply nested under its parent', async () => {
    render(
      <MockedProvider
        mocks={[
          feedMock(null, 248, 2),
          commentsMock([topLevel]),
          {
            request: {
              query: CreateCommentDocument,
              variables: { postId: '1', parentId: 'c1', body: 'Nice' },
            },
            result: {
              data: {
                createComment: {
                  __typename: 'Comment',
                  id: 'c3',
                  postId: '1',
                  parentId: 'c1',
                  body: 'Nice',
                  createdAt: '2026-11-25T11:00:00Z',
                  author: bob,
                  reactionCount: 0,
                  myReaction: null,
                },
              },
            },
          },
        ]}
      >
        <FeedPostCard />
      </MockedProvider>,
    )

    fireEvent.click(await screen.findByLabelText('Comment'))
    fireEvent.click(await screen.findByRole('button', { name: 'Reply to Alice' }))

    const input = screen.getByPlaceholderText('Reply…')
    expect(input).toHaveValue('@alice ')
    fireEvent.change(input, { target: { value: 'Nice' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }))

    // The reply form closes only after the mutation resolves, which avoids
    // asserting against the transient optimistic cache layer (same reason as
    // the top-level comment test).
    await waitFor(() => expect(screen.queryByPlaceholderText('Reply…')).not.toBeInTheDocument())
    const replies = await screen.findByTestId('replies-c1')
    expect(replies).toHaveClass('ml-12')
    expect(within(replies).getAllByText('Nice')).toHaveLength(1)
    expect(await screen.findByRole('button', { name: '1 reply' })).toBeInTheDocument()
  })

  it('toggles a parent between expanded and collapsed replies', async () => {
    render(
      <MockedProvider
        mocks={[
          feedMock(null, 248, 3),
          commentsMock([
            topLevel,
            { __typename: 'Comment', id: 'c4', body: 'First reply', parentId: 'c1', createdAt: '2026-11-25T10:05:00Z', author: bob },
            { __typename: 'Comment', id: 'c5', body: 'Second reply', parentId: 'c1', createdAt: '2026-11-25T10:06:00Z', author: bob },
          ]),
        ]}
      >
        <FeedPostCard />
      </MockedProvider>,
    )

    fireEvent.click(await screen.findByLabelText('Comment'))
    expect(await screen.findByText('First reply')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '2 replies' }))
    expect(screen.queryByText('First reply')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '2 replies' }))
    expect(screen.getByText('First reply')).toBeInTheDocument()
  })
})

describe('PostCard delete', () => {
  function meMock(role: string, username: string) {
    return {
      request: { query: MeDocument },
      result: {
        data: {
          me: {
            __typename: 'Member',
            id: '9',
            username,
            displayName: 'Viewer',
            bio: null,
            location: null,
            link: null,
            skills: [],
            avatarMediaId: null,
            avatarUrl: null,
            role,
            status: 'ACTIVE',
            language: 'en',
            followerCount: 0,
            followingCount: 0,
            isFollowing: false,
            createdAt: '2024-01-01T00:00:00Z',
          },
        },
      },
    }
  }

  function renderCard(mocks: unknown[]) {
    return render(
      <MockedProvider mocks={mocks as never}>
        <I18nProvider>
          <PostCard post={post} />
        </I18nProvider>
      </MockedProvider>,
    )
  }

  it('shows Delete to the author and hides the menu from other members', async () => {
    const first = renderCard([meMock('member', 'dara')])
    fireEvent.click(await screen.findByRole('button', { name: 'More options' }))
    expect(await screen.findByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
    first.unmount()

    renderCard([meMock('member', 'someone-else')])
    await screen.findByText(/A beautiful day/)
    expect(screen.queryByRole('button', { name: 'More options' })).not.toBeInTheDocument()
  })

  it('shows Delete to an admin on another member post', async () => {
    renderCard([meMock('admin', 'moderator')])

    fireEvent.click(await screen.findByRole('button', { name: 'More options' }))

    expect(await screen.findByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
  })

  it('requires confirmation and shows a tombstone after deleting', async () => {
    renderCard([
      meMock('member', 'dara'),
      {
        request: { query: DeletePostDocument, variables: { id: '1' } },
        result: { data: { deletePost: true } },
      },
    ])

    fireEvent.click(await screen.findByRole('button', { name: 'More options' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))

    const dialog = await screen.findByRole('dialog', { name: 'Delete post?' })
    expect(within(dialog).getByText('This cannot be undone.')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('This post was deleted')).toBeInTheDocument()
    expect(screen.queryByText(/A beautiful day/)).not.toBeInTheDocument()
  })

  it('reverts the tombstone when the delete fails', async () => {
    renderCard([
      meMock('member', 'dara'),
      {
        request: { query: DeletePostDocument, variables: { id: '1' } },
        error: new Error('offline'),
      },
    ])

    fireEvent.click(await screen.findByRole('button', { name: 'More options' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete post?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not delete the post. Try again.')
    expect(screen.queryByText('This post was deleted')).not.toBeInTheDocument()
    expect(screen.getByText(/A beautiful day/)).toBeInTheDocument()
  })
})

describe('PostCard share', () => {
  it('opens the share sheet from the Share action', async () => {
    renderPostCard(
      <I18nProvider>
        <PostCard post={post} />
      </I18nProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Share' }))

    expect(await screen.findByRole('dialog', { name: 'Share post' })).toBeInTheDocument()
  })
})
