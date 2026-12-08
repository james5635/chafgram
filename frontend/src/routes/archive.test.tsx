import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import type { ReactNode } from 'react'

const search = vi.hoisted(() => ({ value: { month: '2026-11' } as { month?: string } }))
const navigate = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useSearch: () => search.value,
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/archive' }),
    useNavigate: () => navigate,
    Link: ({ to, children, ...rest }: Record<string, any>) => <a href={String(to)} {...rest}>{children as ReactNode}</a>,
  }
})

vi.mock('../lib/timezone', () => ({ localTimezone: () => 'UTC' }))
vi.mock('../components/StoryViewer', () => ({
  default: ({ initialStoryIndex }: { initialStoryIndex?: number }) => (
    <div data-testid="viewer" data-start={initialStoryIndex} />
  ),
}))

import { Archive } from './archive'
import { MeDocument, MyStoryArchiveDocument } from '../generated/graphql'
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

const AUTHOR = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice',
  avatarMediaId: null,
  avatarUrl: null,
}

const story = (id: string) => ({
  __typename: 'Story' as const,
  id,
  mediaId: `m-${id}`,
  mediaUrl: `/api/media/${id}`,
  mediaKind: 'image',
  createdAt: '2026-11-05T10:00:00Z',
  expiresAt: '2026-11-06T10:00:00Z',
  viewed: true,
  myReaction: null,
  overlays: null,
  author: AUTHOR,
})

const insights = (views: number) => ({ __typename: 'StoryInsights' as const, views, replies: 1, shares: 0, exits: 2 })

const ARCHIVE = {
  __typename: 'StoryArchive' as const,
  month: '2026-11',
  days: [{
    __typename: 'StoryArchiveDay' as const,
    date: '2026-11-05',
    stories: [
      { __typename: 'ArchivedStory' as const, story: story('s1'), insights: insights(1) },
      { __typename: 'ArchivedStory' as const, story: story('s2'), insights: insights(2) },
    ],
    insights: insights(3),
  }],
  insights: insights(3),
}

const EMPTY_DECEMBER = {
  __typename: 'StoryArchive' as const,
  month: '2026-12',
  days: [],
  insights: { __typename: 'StoryInsights', views: 0, replies: 0, shares: 0, exits: 0 },
}

const meMock = { request: { query: MeDocument }, result: { data: { me: ME } } }

function renderArchive(mocks: unknown[]) {
  return render(
    <MockedProvider mocks={[meMock, meMock, ...(mocks as never[])]}>
      <I18nProvider>
        <Archive />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  search.value = { month: '2026-11' }
  navigate.mockClear()
})

describe('Archive', () => {
  it('renders the month, opens a day and replays from the tapped story', async () => {
    renderArchive([
      { request: { query: MyStoryArchiveDocument, variables: { month: '2026-11', timezone: 'UTC' } }, result: { data: { myStoryArchive: ARCHIVE } } },
    ])

    expect(await screen.findByText('November 2026')).toBeInTheDocument()

    fireEvent.click(await screen.findByRole('button', { name: 'November 5, 2026' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Story 2' }))

    expect(screen.getByTestId('viewer')).toHaveAttribute('data-start', '1')
  }, 10000)

  it('moves between months', async () => {
    renderArchive([
      { request: { query: MyStoryArchiveDocument, variables: { month: '2026-11', timezone: 'UTC' } }, result: { data: { myStoryArchive: ARCHIVE } } },
      { request: { query: MyStoryArchiveDocument, variables: { month: '2026-12', timezone: 'UTC' } }, result: { data: { myStoryArchive: EMPTY_DECEMBER } } },
    ])

    expect(await screen.findByText('November 2026')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }))

    expect(await screen.findByText('December 2026')).toBeInTheDocument()
  })

  it('shows an empty month', async () => {
    renderArchive([{
      request: { query: MyStoryArchiveDocument, variables: { month: '2026-11', timezone: 'UTC' } },
      result: { data: { myStoryArchive: { ...ARCHIVE, days: [], insights: EMPTY_DECEMBER.insights } } },
    }])

    expect(await screen.findByText('No archived stories this month.')).toBeInTheDocument()
  })
})
