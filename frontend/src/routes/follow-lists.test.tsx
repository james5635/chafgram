import { MockedProvider } from '@apollo/client/testing/react'
import type { MockedResponse } from '@apollo/client/testing'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import {
  FollowersDocument,
  FollowingDocument,
  FollowDocument,
  UnfollowDocument,
  MeDocument,
} from '../generated/graphql'

const { params, useParams } = vi.hoisted(() => ({
  params: { username: 'rojame' },
  useParams: vi.fn(() => params),
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useParams,
    useLocation: () => ({ pathname: '/profile/rojame/followers' }),
    useNavigate: () => vi.fn(),
    Link: ({ to, params, children, ...rest }: {
      to: string
      params?: Record<string, string>
      children: ReactNode
      [key: string]: unknown
    }) => {
      let href = String(to)
      for (const [key, value] of Object.entries(params ?? {})) {
        href = href.replace(`$${key}`, value).replace(`:${key}`, value)
      }
      return <a href={href} {...rest}>{children}</a>
    },
  }
})

import { Followers } from './profile_.$username.followers'
import { Following } from './profile_.$username.following'

const ME = {
  __typename: 'Member' as const,
  id: '1',
  username: 'rojame',
  displayName: 'Rojame',
  bio: null,
  avatarMediaId: null,
  role: 'MEMBER',
  status: 'ACTIVE',
  followerCount: 1,
  followingCount: 1,
  isFollowing: false,
}

const BOB = {
  __typename: 'Member' as const,
  id: '2',
  username: 'bob',
  displayName: 'Bob Builder',
  bio: 'Builds things',
  avatarMediaId: null,
  followerCount: 5,
  followingCount: 3,
  isFollowing: false,
}

const meMock = { request: { query: MeDocument }, result: { data: { me: ME } } }
const followMock = { request: { query: FollowDocument, variables: { id: '2' } }, result: { data: { follow: true } } }
const unfollowMock = { request: { query: UnfollowDocument, variables: { id: '2' } }, result: { data: { unfollow: true } } }

function followersMock(result: unknown, username = 'rojame') {
  return {
    request: { query: FollowersDocument, variables: { username, first: 50 } },
    result: { data: { followers: result } },
  }
}

function followingMock(result: unknown, username = 'rojame') {
  return {
    request: { query: FollowingDocument, variables: { username, first: 50 } },
    result: { data: { following: result } },
  }
}

function renderScreen(ui: ReactNode, mocks: ReadonlyArray<MockedResponse>) {
  return render(<MockedProvider mocks={mocks}>{ui}</MockedProvider>)
}

beforeEach(() => {
  params.username = 'rojame'
})

describe('Followers and Following routes', () => {
  it('lists followers with a link and follow action', async () => {
    renderScreen(<Followers />, [meMock, followersMock([BOB]), followMock, unfollowMock])

    expect(useParams).toHaveBeenCalledWith({ strict: false })
    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
    // The list is a responsive card grid, not a single-column list.
    expect(screen.getByRole('list')).toHaveClass('grid')
    expect(screen.getByText('@bob')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Bob Builder/ })).toHaveAttribute('href', '/profile/bob')
    fireEvent.click(screen.getByRole('button', { name: 'Follow Bob Builder' }))
    expect(screen.getByRole('button', { name: 'Unfollow Bob Builder' })).toBeInTheDocument()
  })

  it('shows the following state for members already followed', async () => {
    renderScreen(<Following />, [meMock, followingMock([{ ...BOB, isFollowing: true }]), unfollowMock])

    expect(await screen.findByRole('button', { name: 'Unfollow Bob Builder' })).toBeInTheDocument()
  })

  it('shows an empty state for each list', async () => {
    const followers = renderScreen(<Followers />, [meMock, followersMock([])])
    expect(await screen.findByText('No followers yet.')).toBeInTheDocument()
    followers.unmount()

    renderScreen(<Following />, [meMock, followingMock([])])
    expect(await screen.findByText('No following yet.')).toBeInTheDocument()
  })

  it('shows an error with a path forward', async () => {
    renderScreen(<Followers />, [
      meMock,
      {
        request: { query: FollowersDocument, variables: { username: 'rojame', first: 50 } },
        error: new Error('Network error'),
      },
    ])

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not load followers/)
  })

  it('shows an error when the me lookup fails', async () => {
    params.username = 'me'
    renderScreen(<Followers />, [
      { request: { query: MeDocument }, error: new Error('Network error') },
      { request: { query: MeDocument }, error: new Error('Network error') },
    ])

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not load followers/)
    expect(screen.queryByText('No followers yet.')).not.toBeInTheDocument()
  })

  it('resolves the me route param before querying', async () => {
    params.username = 'me'
    renderScreen(<Followers />, [
      meMock,
      { request: { query: MeDocument }, result: { data: { me: ME } } },
      followersMock([BOB], 'rojame'),
    ])

    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
  })
})
