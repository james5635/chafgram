import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemberDocument, MeDocument, MemberPostsDocument, FollowDocument, UnfollowDocument, UpdateProfileDocument } from '../generated/graphql'

const { navigate, params } = vi.hoisted(() => ({
  navigate: vi.fn(),
  params: { username: 'rojame' },
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/profile/rojame' }),
    useParams: () => params,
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

import { Profile } from './profile.$username'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'rojame',
  displayName: 'Rojame',
  bio: 'Software Engineer',
  location: 'Phnom Penh',
  link: 'https://example.com',
  skills: ['Python', 'TypeScript'],
  avatarMediaId: null,
  coverMediaId: null,
  coverUrl: 'https://cdn.test/cover.jpg',
  role: 'MEMBER',
  status: 'ACTIVE',
  language: 'en',
  followerCount: 128,
  followingCount: 320,
  isFollowing: false,
  createdAt: '2024-03-15T12:00:00Z',
}

const MEMBER_POST = {
  __typename: 'Post' as const,
  id: 'post-1',
  type: 'NOTE',
  body: 'My profile post',
  editedAt: null,
  createdAt: '2026-11-27T10:00:00Z',
  commentCount: 0,
  reactionCount: 0,
  myReaction: null,
  isSaved: false,
  mediaIds: [],
  mediaUrls: [],
  author: {
    __typename: 'Member' as const,
    id: '1',
    username: 'rojame',
    displayName: 'Rojame',
    avatarMediaId: null,
  },
}

const memberMock = {
  request: { query: MemberDocument, variables: { username: 'rojame' } },
  result: { data: { member: { ...MEMBER } } },
}
const meMock = { request: { query: MeDocument }, result: { data: { me: { ...MEMBER } } } }

function updateProfileMock(displayName: string) {
  return {
    request: {
      query: UpdateProfileDocument,
      variables: {
        displayName,
        bio: 'Software Engineer',
        location: 'Phnom Penh',
        link: 'https://example.com',
        skills: ['Python', 'TypeScript'],
        avatarMediaId: null,
      },
    },
    result: { data: { updateProfile: { ...MEMBER, displayName } } },
  }
}

function postsMock(result: unknown) {
  return {
    request: { query: MemberPostsDocument, variables: { username: 'rojame', first: 20 } },
    result: { data: { memberPosts: result } },
  }
}

const followMock = {
  request: { query: FollowDocument, variables: { id: '1' } },
  result: { data: { follow: true } },
}
const unfollowMock = {
  request: { query: UnfollowDocument, variables: { id: '1' } },
  result: { data: { unfollow: true } },
}

const mocks = [memberMock, meMock, postsMock([MEMBER_POST]), followMock, unfollowMock]

function renderScreen(ui: ReactNode, screenMocks: ReadonlyArray<MockedResponse> = mocks) {
  return render(<MockedProvider mocks={screenMocks}>{ui}</MockedProvider>)
}

beforeEach(() => {
  navigate.mockClear()
  params.username = 'rojame'
})

describe('Profile screen', () => {
  it('renders identity, stats, and tabs', async () => {
    renderScreen(<Profile />)

    expect(await screen.findByRole('heading', { name: 'Rojame' })).toBeInTheDocument()
    expect(screen.getAllByText('@rojame').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/128/).length).toBeGreaterThan(0)
    for (const tab of ['Posts', 'Replies', 'Media', 'Likes']) {
      expect(screen.getByRole('button', { name: tab })).toBeInTheDocument()
    }
    expect(await screen.findByRole('button', { name: 'Follow Rojame' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /128 Followers/ })).toHaveAttribute('href', '/profile/rojame/followers')
    expect(screen.getByRole('link', { name: /320 Following/ })).toHaveAttribute('href', '/profile/rojame/following')
  })

  it('renders the About panel with live member data', async () => {
    renderScreen(<Profile />)
    expect(screen.getByText('About')).toBeInTheDocument()
    expect(await screen.findByText(/Phnom Penh/)).toBeInTheDocument()
    const link = await screen.findByRole('link', { name: /example.com/ })
    expect(link).toHaveAttribute('href', 'https://example.com')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
    expect(screen.getByText('Python')).toBeInTheDocument()
    expect(screen.getByText('TypeScript')).toBeInTheDocument()
    expect(screen.getByText(/Joined March 2024/)).toBeInTheDocument()
  })

  it('hides empty About rows but keeps Join date', async () => {
    renderScreen(<Profile />, [
      { ...memberMock, result: { data: { member: { ...MEMBER, location: null, link: null, skills: [] } } } },
      meMock,
      postsMock([]),
    ])

    expect(await screen.findByText(/Joined March 2024/)).toBeInTheDocument()
    expect(screen.queryByText('Phnom Penh')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /example.com/ })).not.toBeInTheDocument()
  })

  it('renders the member avatar from the signed url the backend provides', async () => {
    const { container } = renderScreen(<Profile />, [
      {
        ...memberMock,
        result: {
          data: {
            member: { ...MEMBER, avatarMediaId: '42', avatarUrl: '/api/media/42?exp=1&uid=1&sig=abc' },
          },
        },
      },
      meMock,
      postsMock([MEMBER_POST]),
    ])

    expect(await screen.findByRole('heading', { name: 'Rojame' })).toBeInTheDocument()
    const image = container.querySelector('img[src="/api/media/42?exp=1&uid=1&sig=abc"]')
    expect(image).not.toBeNull()
    expect(image).toHaveAttribute('alt', 'Rojame')
  })

  it('falls back to the initials when the member has no avatar url', async () => {
    const { container } = renderScreen(<Profile />, [
      { ...memberMock, result: { data: { member: { ...MEMBER, avatarUrl: null } } } },
      meMock,
      postsMock([MEMBER_POST]),
    ])

    expect(await screen.findByRole('heading', { name: 'Rojame' })).toBeInTheDocument()
    expect(container.querySelector('img[alt="Rojame"]')).toBeNull()
    expect(container.querySelector('[data-slot="avatar-fallback"]')).toHaveTextContent('R')
  })

  it('renders the member cover image', async () => {
    renderScreen(<Profile />)

    await waitFor(() => expect(screen.getByRole('img', { name: 'Profile cover' }))
      .toHaveAttribute('src', 'https://cdn.test/cover.jpg'))
    // The banner is flush with the card's top/sides, not inset by card padding.
    expect(screen.getByRole('img', { name: 'Profile cover' }).closest('[data-slot="card"]'))
      .toHaveClass('py-0')
  })

  it('opens Edit Profile with the current member values', async () => {
    params.username = 'me'
    renderScreen(<Profile />, [meMock, postsMock([MEMBER_POST])])

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Profile' }))

    expect(await screen.findByRole('dialog', { name: 'Edit Profile' })).toBeInTheDocument()
    expect(screen.getByLabelText('Display name')).toHaveValue('Rojame')
    expect(screen.getByLabelText('Bio')).toHaveValue('Software Engineer')
    expect(screen.getByLabelText('Location')).toHaveValue('Phnom Penh')
    expect(screen.getByLabelText('Link')).toHaveValue('https://example.com')
  })

  it('links the archive from your own profile', async () => {
    params.username = 'me'
    renderScreen(<Profile />, [meMock, postsMock([MEMBER_POST])])

    expect(await screen.findByRole('link', { name: 'Archive' })).toHaveAttribute('href', '/archive')
  })

  it('saves a second edit after a first save closed the dialog', async () => {
    params.username = 'me'
    renderScreen(<Profile />, [
      meMock,
      postsMock([MEMBER_POST]),
      updateProfileMock('Rojame II'),
      updateProfileMock('Rojame III'),
    ])

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Profile' }))
    fireEvent.change(await screen.findByLabelText('Display name'), { target: { value: 'Rojame II' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    fireEvent.click(screen.getByRole('button', { name: 'Edit Profile' }))
    fireEvent.change(await screen.findByLabelText('Display name'), { target: { value: 'Rojame III' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('shows the members posts on the Posts tab', async () => {
    renderScreen(<Profile />)

    expect(await screen.findByText('My profile post')).toBeInTheDocument()
  })

  it('queries by resolved username on the me route', async () => {
    params.username = 'me'
    renderScreen(<Profile />, [meMock, postsMock([MEMBER_POST])])

    expect(await screen.findByText('My profile post')).toBeInTheDocument()
  })

  it('renders posts as a full-width list outside the profile card', async () => {
    renderScreen(<Profile />)
    const body = await screen.findByText('My profile post')
    const profileCard = screen.getByRole('heading', { name: 'Rojame' }).closest('.island-shell')

    expect(profileCard).not.toContainElement(body)
    expect(body.closest('.page-wrap')).not.toBeNull()

    const postsSection = body.closest('section')!
    expect(postsSection).toHaveClass('mt-8', 'space-y-6')

    const list = postsSection.querySelector('.space-y-6') as HTMLElement | null
    expect(list).not.toBeNull()
    expect(list).not.toBe(postsSection)
    expect(list!).not.toHaveClass('grid')
    expect(list!.className).not.toMatch(/grid-cols-/)
    expect(list!).toContainElement(body)
    expect(profileCard!.compareDocumentPosition(postsSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows an empty state when the member has no posts', async () => {
    renderScreen(<Profile />, [memberMock, postsMock([])])

    expect(await screen.findByText('No posts yet.')).toBeInTheDocument()
  })

  it('does not show the empty state while the member query is still loading', () => {
    const { container } = renderScreen(<Profile />, [
      { ...memberMock, delay: 5000 },
      postsMock([MEMBER_POST]),
    ])

    expect(screen.queryByText('No posts yet.')).not.toBeInTheDocument()

    const postsRegion = container.querySelector('.mt-8.space-y-6 [aria-busy="true"]') as HTMLElement | null
    expect(postsRegion).not.toBeNull()
    const skeletons = postsRegion!.querySelectorAll('.animate-pulse')
    expect(skeletons).toHaveLength(3)
    const wrapper = skeletons[0].parentElement!
    expect(wrapper).toHaveClass('space-y-6')
    expect(wrapper).not.toHaveClass('grid')
    expect(wrapper.className).not.toMatch(/grid-cols-/)
  })

  it('follows another member and increments the follower count optimistically', async () => {
    renderScreen(<Profile />)

    const follow = await screen.findByRole('button', { name: 'Follow Rojame' })
    fireEvent.click(follow)

    expect(screen.getByRole('button', { name: 'Unfollow Rojame' })).toBeInTheDocument()
    expect(screen.getAllByText(/129/).length).toBeGreaterThan(0)
  })

  it('does not show Edit Profile while another member is unresolved', async () => {
    renderScreen(<Profile />, [
      meMock,
      {
        request: { query: MemberDocument, variables: { username: 'rojame' } },
        error: new Error('Network error'),
      },
    ])

    expect(await screen.findByText(/Could not load profile/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Profile' })).not.toBeInTheDocument()
  })

  it('keeps Edit Profile and no Follow button on the own profile', async () => {
    params.username = 'me'
    renderScreen(<Profile />, [meMock, postsMock([])])

    expect(await screen.findByRole('button', { name: 'Edit Profile' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Follow/ })).not.toBeInTheDocument()
  })

  it('shows an error state when the query fails', async () => {
    renderScreen(<Profile />, [
      memberMock,
      {
        request: { query: MemberPostsDocument, variables: { username: 'rojame', first: 20 } },
        error: new Error('Network error'),
      },
    ])

    expect(await screen.findByText(/Could not load posts/)).toBeInTheDocument()
  })
})