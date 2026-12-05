import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import type { ReactNode } from 'react'

const params = vi.hoisted(() => ({ value: { postId: '1' } }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useParams: () => params.value,
    useLocation: () => ({ pathname: '/post/1' }),
    useNavigate: () => vi.fn(),
    Link: ({ to, children, ...rest }: { to: string; children: ReactNode; [key: string]: unknown }) => (
      <a href={String(to)} {...rest}>{children}</a>
    ),
  }
})

vi.mock('../components/AppShell', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

import { PostDetail } from './post.$postId'
import { MeDocument, PostByIdDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'

const ME = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice',
  bio: null,
  location: null,
  link: null,
  skills: [],
  avatarMediaId: null,
  avatarUrl: null,
  role: 'member',
  status: 'active',
  language: 'en',
  followerCount: 0,
  followingCount: 0,
  isFollowing: false,
  createdAt: '2024-01-01T00:00:00Z',
}

const POST = {
  __typename: 'Post' as const,
  id: '1',
  type: 'NOTE',
  visibility: 'PUBLIC',
  body: 'Shared post body',
  editedAt: null,
  createdAt: '2026-12-05T10:00:00Z',
  commentCount: 0,
  reactionCount: 0,
  myReaction: null,
  isSaved: false,
  mediaIds: [],
  mediaUrls: [],
  author: {
    __typename: 'Member' as const,
    id: '2',
    username: 'maya',
    displayName: 'Maya',
    avatarMediaId: null,
    avatarUrl: null,
  },
}

const meMock = { request: { query: MeDocument }, result: { data: { me: ME } } }

function renderRoute(mocks: unknown[]) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <PostDetail />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  params.value = { postId: '1' }
  localStorage.clear()
})

describe('Post detail route', () => {
  it('renders the shared post by id', async () => {
    renderRoute([
      meMock,
      { request: { query: PostByIdDocument, variables: { id: '1' } }, result: { data: { post: POST } } },
    ])

    expect(await screen.findByText('Shared post body')).toBeInTheDocument()
  })

  it('shows a not-available state when the post is gone', async () => {
    renderRoute([
      meMock,
      { request: { query: PostByIdDocument, variables: { id: '1' } }, result: { data: { post: null } } },
    ])

    expect(await screen.findByText('This post is not available.')).toBeInTheDocument()
  })
})
