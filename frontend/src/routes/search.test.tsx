import { MockedProvider } from '@apollo/client/testing/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import { MeDocument, MemberDirectoryDocument, FollowDocument, UnfollowDocument } from '../generated/graphql'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useLocation: () => ({ pathname: '/search' }),
    useSearch: () => ({ q: '' }),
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
  avatarUrl: null,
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
  avatarUrl: null,
  role: 'member',
  status: 'active',
  isFollowing: false,
}

const BELLA = {
  __typename: 'Member' as const,
  id: '3',
  username: 'bella',
  displayName: 'Bella Design',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  role: 'member',
  status: 'active',
  isFollowing: false,
}

const CAROL = {
  __typename: 'Member' as const,
  id: '4',
  username: 'carol',
  displayName: 'Carol Ops',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  role: 'member',
  status: 'active',
  isFollowing: false,
}

const DANA = {
  __typename: 'Member' as const,
  id: '5',
  username: 'dana',
  displayName: 'Dana Suspended',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  role: 'member',
  status: 'suspended',
  isFollowing: false,
}

const EVE = {
  __typename: 'Member' as const,
  id: '6',
  username: 'eve',
  displayName: 'Eve Gone',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  role: 'member',
  status: 'deactivated',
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

function directoryMock(members: unknown[], nextCursor: string | null = null, query = '', cursor: string | null = null) {
  return {
    request: { query: MemberDirectoryDocument, variables: { query, first: 20, cursor } },
    result: { data: { memberDirectory: { members, nextCursor } } },
  }
}

const input = () => screen.getByPlaceholderText(/Search people/)

describe('Search screen', () => {
  it('loads the member directory on mount without typing', async () => {
    renderScreen([...meMocks, directoryMock([BOB, BELLA])])

    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
    expect(screen.getByText('@bob')).toBeInTheDocument()
    expect(screen.getByText('Bella Design')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Bob Builder/ })).toHaveAttribute('href', '/profile/bob')
    expect(screen.getByText('Bob Builder').closest('[data-slot="card"]')).not.toBeNull()
    // The directory is a responsive card grid, not a single-column list.
    expect(screen.getByRole('list')).toHaveClass('grid')
  })

  it('typing filters the directory and clearing restores it', async () => {
    renderScreen([...meMocks, directoryMock([BOB, BELLA]), directoryMock([BOB], null, 'bo')])

    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()

    fireEvent.change(input(), { target: { value: 'bo' } })
    // The list swaps to skeletons while the filtered page loads, so wait for
    // Bob to reappear rather than only for Bella to disappear.
    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Bella Design')).not.toBeInTheDocument())

    fireEvent.change(input(), { target: { value: '' } })
    expect(await screen.findByText('Bella Design')).toBeInTheDocument()
    expect(screen.getByText('Bob Builder')).toBeInTheDocument()
  })

  it('load more appends the next page without duplicates', async () => {
    renderScreen([
      ...meMocks,
      directoryMock([BOB, BELLA], 'cursor-1'),
      directoryMock([CAROL, BOB], null, '', 'cursor-1'),
    ])

    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Load more' }))

    expect(await screen.findByText('Carol Ops')).toBeInTheDocument()
    expect(screen.getAllByText('Bob Builder')).toHaveLength(1)
    expect(screen.getByText('Bella Design')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('shows status badges: suspended keeps identity with a disabled follow, deactivated is a plain row', async () => {
    renderScreen([...meMocks, directoryMock([DANA, EVE])])

    expect(await screen.findByText('Suspended')).toHaveAttribute('data-slot', 'badge')
    expect(screen.getByRole('link', { name: /Dana Suspended/ })).toHaveAttribute('href', '/profile/dana')
    expect(screen.getByRole('button', { name: 'Follow Dana Suspended' })).toBeDisabled()

    expect(screen.getByText('Deactivated member')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Eve Gone/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Eve Gone/ })).not.toBeInTheDocument()
  })

  it('escape clears the filter and restores the directory', async () => {
    renderScreen([...meMocks, directoryMock([BOB, BELLA]), directoryMock([BOB], null, 'bo')])

    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
    fireEvent.change(input(), { target: { value: 'bo' } })
    await waitFor(() => expect(screen.queryByText('Bella Design')).not.toBeInTheDocument())

    fireEvent.keyDown(input(), { key: 'Escape' })

    expect(input()).toHaveValue('')
    expect(await screen.findByText('Bella Design')).toBeInTheDocument()
  })

  it('shows an invite hint when the workspace has no other members', async () => {
    renderScreen([...meMocks, directoryMock([])])

    expect(await screen.findByText(/only member/)).toBeInTheDocument()
  })

  it('shows a no-results message when the filter matches nobody', async () => {
    renderScreen([...meMocks, directoryMock([BOB]), directoryMock([], null, 'zz')])

    expect(await screen.findByText('Bob Builder')).toBeInTheDocument()
    fireEvent.change(input(), { target: { value: 'zz' } })

    expect(await screen.findByText('No people found.')).toBeInTheDocument()
  })

  it('shows the real follow state with a sibling follow button', async () => {
    renderScreen([
      ...meMocks,
      directoryMock([{ ...BOB, isFollowing: true }]),
      followMock,
      unfollowMock,
    ])

    const button = await screen.findByRole('button', { name: 'Unfollow Bob Builder' })
    const link = screen.getByRole('link', { name: /Bob Builder/ })

    expect(link).not.toContainElement(button)
    expect(link).toHaveAttribute('href', '/profile/bob')
  })

  it('shows an error with a path forward', async () => {
    renderScreen([
      ...meMocks,
      {
        request: { query: MemberDirectoryDocument, variables: { query: '', first: 20, cursor: null } },
        error: new Error('Network error'),
      },
    ])

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/Could not load the directory/))
  })
})
