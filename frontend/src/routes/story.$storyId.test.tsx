import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import type { ReactNode } from 'react'

const params = vi.hoisted(() => ({ value: { storyId: 's1' } }))
const navigate = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useParams: () => params.value,
    useLocation: () => ({ pathname: '/story/s1' }),
    useNavigate: () => navigate,
    Link: ({ to, params: routeParams, children, ...rest }: Record<string, any>) => {
      let href = String(to)
      if (routeParams) {
        for (const [key, value] of Object.entries(routeParams)) {
          href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
        }
      }
      return <a href={href} {...rest}>{children as ReactNode}</a>
    },
  }
})

import { StoryPermalink } from './story.$storyId'
import { MeDocument, StoryDocument, WorkspaceDocument } from '../generated/graphql'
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

const STORY = {
  __typename: 'Story' as const,
  id: 's1',
  author: {
    __typename: 'Member' as const,
    id: '1',
    username: 'alice',
    displayName: 'Alice',
    avatarMediaId: null,
    avatarUrl: null,
  },
  mediaId: 'm1',
  mediaUrl: '/api/media/1',
  mediaKind: 'image',
  createdAt: '2026-12-07T10:00:00Z',
  expiresAt: '2026-12-08T10:00:00Z',
  viewed: true,
  myReaction: null,
  overlays: null,
}

const meMock = { request: { query: MeDocument }, result: { data: { me: ME } } }

const workspaceMock = {
  request: { query: WorkspaceDocument },
  result: {
    data: {
      workspace: {
        __typename: 'Workspace',
        name: 'Chafgram',
        slug: 'chafgram',
        primaryColor: null,
        logoMediaId: null,
        storyTtlHours: 24,
        storyAutoAdvanceSeconds: 5,
      },
    },
  },
}

function renderRoute(mocks: unknown[]) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <StoryPermalink />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  navigate.mockClear()
})

describe('Story permalink', () => {
  it('renders a live story in the viewer', async () => {
    renderRoute([
      meMock,
      workspaceMock,
      { request: { query: StoryDocument, variables: { id: 's1' } }, result: { data: { story: STORY } } },
    ])

    expect(await screen.findByRole('dialog', { name: 'Story viewer' })).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
  })

  it('shows the expired state when the story is gone', async () => {
    renderRoute([
      meMock,
      { request: { query: StoryDocument, variables: { id: 's1' } }, error: new Error('not found') },
    ])

    expect(await screen.findByText('This story is no longer available')).toBeInTheDocument()
  })
})
