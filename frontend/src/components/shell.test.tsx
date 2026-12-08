import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { CombinedGraphQLErrors } from '@apollo/client/errors'
import type { ReactNode } from 'react'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useLocation: () => ({ pathname: '/' }),
    useNavigate: () => navigate,
    Link: ({ to, children, ...rest }: { to: string; children: ReactNode; [key: string]: unknown }) => (
      <a href={String(to)} {...rest}>{children}</a>
    ),
  }
})

import LeftRail from './LeftRail'
import AppShell from './AppShell'
import { RailProvider, useRail } from '../hooks/useRail'
import { MeDocument } from '../generated/graphql'
import { saveViewer } from '../lib/viewer-cache'
import { I18nProvider } from '../i18n'

function CollapseControl() {
  const { toggle } = useRail()
  return <button type="button" onClick={toggle}>Toggle rail</button>
}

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

const sessionMocks = [
  { request: { query: MeDocument }, result: { data: { me: MEMBER } } },
]

function renderShell(ui: ReactNode) {
  return render(
    <RailProvider>
      <MockedProvider mocks={sessionMocks}>
        <div>
          {ui}
          <CollapseControl />
        </div>
      </MockedProvider>
    </RailProvider>,
  )
}

beforeEach(() => {
  navigate.mockClear()
  localStorage.removeItem('rail-collapsed')
})

describe('LeftRail', () => {
  it('renders the navigation rail and all nav links', () => {
    renderShell(<LeftRail />)

    expect(screen.getByRole('complementary', { name: 'Main navigation' })).toBeInTheDocument()
    for (const label of ['Home', 'Search', 'Explore', 'Watch', 'Messages', 'Notifications', 'Profile']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
  })

  it('shows the cached initial instead of "You" while me is pending', () => {
    saveViewer({ username: 'noface', displayName: 'No Face' })
    render(
      <RailProvider>
        <MockedProvider mocks={[]}>
          <LeftRail />
        </MockedProvider>
      </RailProvider>,
    )

    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveTextContent('No Face')
    expect(screen.getByRole('button', { name: 'Account menu' }).querySelector('[data-slot="avatar-fallback"]'))
      .toHaveTextContent('N')
    expect(screen.queryByText('You')).not.toBeInTheDocument()
  })

  it('skips the me query during boot and renders the cached identity', () => {
    saveViewer({ username: 'noface', displayName: 'No Face' })
    render(
      <RailProvider>
        <MockedProvider mocks={[]}>
          <LeftRail booted={false} />
        </MockedProvider>
      </RailProvider>,
    )

    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveTextContent('No Face')
    expect(screen.queryByText('You')).not.toBeInTheDocument()
  })

  it('collapses the rail to labelled icons', async () => {
    renderShell(<LeftRail />)

    fireEvent.click(screen.getByRole('button', { name: 'Toggle rail' }))

    const rail = screen.getByRole('complementary', { name: 'Main navigation' })
    expect(rail).toHaveStyle({ width: '64px' })

    for (const label of ['Home', 'Search', 'Explore', 'Watch', 'Messages', 'Notifications', 'Profile']) {
      const link = screen.getByRole('link', { name: label })
      expect(link).toBeInTheDocument()
      expect(link).not.toHaveTextContent(label)
    }
    expect(screen.queryByText('3')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create post' })).not.toBeInTheDocument()
    expect(screen.queryByText('Create Post')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
  })

  it('keeps the collapse toggle on the right and hides the watermark when collapsed', () => {
    renderShell(<LeftRail />)

    const rail = screen.getByRole('complementary', { name: 'Main navigation' })
    expect(rail).toHaveClass('top-0')
    expect(rail).not.toHaveClass('top-14')
    expect(screen.getByRole('link', { name: 'Chafgram home' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Search' })).toHaveAttribute('href', '/search')
    expect(screen.getByRole('button', { name: 'Collapse navigation' })).toHaveClass('ml-auto')

    fireEvent.click(screen.getByRole('button', { name: 'Collapse navigation' }))
    const expand = screen.getByRole('button', { name: 'Expand navigation' })
    expect(expand).toBeInTheDocument()
    // Same icon size as the nav links, centered, with breathing room below.
    expect(expand).toHaveClass('mx-auto')
    expect(expand.querySelector('svg')).toHaveClass('size-5')
    expect(expand.parentElement).toHaveClass('mb-6')
    expect(screen.queryByRole('link', { name: 'Chafgram home' })).not.toBeInTheDocument()
    expect(screen.queryByText('Chafgram')).not.toBeInTheDocument()
  })

  it('resizes the rail from the keyboard', () => {
    renderShell(<LeftRail />)
    const rail = screen.getByRole('complementary', { name: 'Main navigation' })
    const handle = screen.getByRole('separator', { name: 'Resize navigation' })

    fireEvent.keyDown(handle, { key: 'ArrowRight' })
    expect(rail).toHaveStyle({ width: '272px' })

    fireEvent.keyDown(handle, { key: 'Home' })
    expect(rail).toHaveStyle({ width: '200px' })
  })

  it('does not show unread badges in the navigation links', () => {
    renderShell(<LeftRail />)

    expect(screen.queryByText('3')).not.toBeInTheDocument()
    expect(screen.queryByText('5')).not.toBeInTheDocument()
  })

  it('renders the user chip without a Create Post action', async () => {
    renderShell(<LeftRail />)

    expect(screen.queryByRole('button', { name: 'Create post' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Create Post/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
    expect(await screen.findByText('Rojame')).toBeInTheDocument()
    expect(screen.getByText('@rojame')).toBeInTheDocument()
  })

  it('opens the account menu instead of showing a More or profile link', () => {
    renderShell(<LeftRail />)

    expect(screen.queryByRole('link', { name: 'More' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Your profile' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /Sign out/ })).toBeInTheDocument()
  })

  it('shows the signed-in member instead of a hardcoded name', async () => {
    render(
      <MockedProvider
        mocks={[
          {
            request: { query: MeDocument },
            result: {
              data: { me: { ...MEMBER, displayName: 'Dev Admin', username: 'devadmin' } },
            },
          },
        ]}
      >
        <LeftRail />
      </MockedProvider>,
    )

    expect(await screen.findByText('Dev Admin')).toBeInTheDocument()
    expect(screen.getByText('@devadmin')).toBeInTheDocument()
    expect(screen.getByLabelText('Dev Admin')).toBeInTheDocument()
    expect(screen.queryByText('Rojame')).not.toBeInTheDocument()
  })
})

describe('AppShell', () => {
  it('renders children alongside the rail and optional right rail', () => {
    renderShell(
      <AppShell rightRail={<aside data-testid="right-rail">Right</aside>}>
        <p data-testid="content">Content</p>
      </AppShell>
    )

    expect(screen.getByTestId('content')).toBeInTheDocument()
    expect(screen.getByTestId('right-rail')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Main navigation' })).toBeInTheDocument()
    const offset = screen.getByTestId('content').parentElement!.parentElement!
    expect(offset).toHaveClass('min-h-screen')
    expect(offset).not.toHaveClass('min-h-[calc(100vh-14rem)]')
  })

  it('shrinks the content offset when the rail collapses', () => {
    const { container } = renderShell(
      <AppShell>
        <p data-testid="content">Content</p>
      </AppShell>,
    )
    const offset = screen.getByTestId('content').parentElement!.parentElement!

    expect(offset).toHaveClass('pt-6')
    expect(offset).toHaveStyle({ paddingLeft: '256px' })

    fireEvent.click(screen.getByRole('button', { name: 'Toggle rail' }))

    expect(offset).toHaveStyle({ paddingLeft: '64px' })
    expect(container).toBeInTheDocument()
  })

  it('works without a right rail', () => {
    renderShell(
      <AppShell>
        <p data-testid="content">Only content</p>
      </AppShell>
    )

    expect(screen.getByTestId('content')).toBeInTheDocument()
    expect(screen.queryByTestId('right-rail')).not.toBeInTheDocument()
  })

  it('sends the visitor to the sign-in screen when the session is missing', async () => {
    window.history.replaceState({}, '', '/settings')
    render(
      <MockedProvider
        mocks={[
          {
            request: { query: MeDocument },
            error: new CombinedGraphQLErrors({
              data: null,
              errors: [{ message: 'Unauthorized', extensions: { classification: 'UNAUTHORIZED' } }],
            }),
          },
        ]}
      >
        <AppShell>
          <p data-testid="content">Content</p>
        </AppShell>
      </MockedProvider>
    )

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/login' }))
  })

  it('shows Japanese navigation labels when the language is ja', () => {
    localStorage.setItem('language', 'ja')
    render(
      <RailProvider>
        <MockedProvider mocks={sessionMocks}>
          <I18nProvider><LeftRail /></I18nProvider>
        </MockedProvider>
      </RailProvider>,
    )

    expect(screen.getByRole('link', { name: 'ホーム' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '検索' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Home' })).not.toBeInTheDocument()
  })
})