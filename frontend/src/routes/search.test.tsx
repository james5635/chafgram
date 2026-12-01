import { MockedProvider } from '@apollo/client/testing/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import { MeDocument, SearchMembersDocument, FollowDocument, UnfollowDocument } from '../generated/graphql'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useLocation: () => ({ pathname: '/search' }),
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

import { Search } from './search'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice Admin',
  bio: 'Workspace admin',
  avatarMediaId: null,
  role: 'ADMIN',
  status: 'ACTIVE',
  followerCount: 0,
  followingCount: 0,
  isFollowing: false,
}

const BOB = {
  __typename: 'Member' as const,
  id: '2',
  username: 'bob',
  displayName: 'Bob Builder',
  bio: 'Builds things',
  avatarMediaId: null,
  isFollowing: false,
}

const BELLA = {
  __typename: 'Member' as const,
  id: '3',
  username: 'bella',
  displayName: 'Bella Design',
  bio: null,
  avatarMediaId: null,
  isFollowing: false,
}

const followMock = {
  request: { query: FollowDocument, variables: { id: '2' } },
  result: { data: { follow: true } },
}
const unfollowMock = {
  request: { query: UnfollowDocument, variables: { id: '2' } },
  result: { data: { unfollow: true } },
}

function renderScreen(mocks: unknown[]) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <Search />
    </MockedProvider>,
  )
}

const meMocks = [
  { request: { query: MeDocument }, result: { data: { me: MEMBER } } },
  { request: { query: MeDocument }, result: { data: { me: MEMBER } } },
]

function searchMock(result: unknown, query = 'bo') {
  return {
    request: { query: SearchMembersDocument, variables: { query, first: 20 } },
    result: { data: { searchMembers: result } },
  }
}

describe('Search screen', () => {
  it('shows an idle prompt before a search', () => {
    renderScreen([...meMocks])

    expect(screen.getByPlaceholderText(/Search people/)).toBeInTheDocument()
    expect(screen.getByText(/Search for colleagues/)).toBeInTheDocument()
  })

  it('shows matching people linking to their profiles', async () => {
    renderScreen([...meMocks, searchMock([BOB, BELLA])])

    fireEvent.change(screen.getByPlaceholderText(/Search people/), { target: { value: 'bo' } })

    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
    expect(screen.getByText('@bob')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Bob Builder/ })).toHaveAttribute('href', '/profile/bob')
  })

  it('shows the real follow state with a sibling follow button', async () => {
    renderScreen([
      ...meMocks,
      searchMock([{ ...BOB, isFollowing: true }]),
      followMock,
      unfollowMock,
    ])

    fireEvent.change(screen.getByPlaceholderText(/Search people/), { target: { value: 'bo' } })

    const button = await screen.findByRole('button', { name: 'Unfollow Bob Builder' })
    const link = screen.getByRole('link', { name: /Bob Builder/ })

    expect(link).not.toContainElement(button)
    expect(link).toHaveAttribute('href', '/profile/bob')
  })

  it('shows a no-results message', async () => {
    renderScreen([...meMocks, searchMock([])])

    fireEvent.change(screen.getByPlaceholderText(/Search people/), { target: { value: 'bo' } })

    expect(await screen.findByText('No people found.')).toBeInTheDocument()
  })

  it('shows an error with a path forward', async () => {
    renderScreen([
      ...meMocks,
      {
        request: { query: SearchMembersDocument, variables: { query: 'bo', first: 20 } },
        error: new Error('Network error'),
      },
    ])

    fireEvent.change(screen.getByPlaceholderText(/Search people/), { target: { value: 'bo' } })

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Could not search people/))
  })
})
