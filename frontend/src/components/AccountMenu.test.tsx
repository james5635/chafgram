import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MockedProvider } from '@apollo/client/testing/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { MouseEvent, ReactNode } from 'react'

const mocks = vi.hoisted(() => ({
  location: { pathname: '/' },
  logoutRequest: vi.fn(),
  clearAccessToken: vi.fn(),
  navigate: vi.fn(),
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useLocation: () => mocks.location,
    useNavigate: () => mocks.navigate,
    Link: ({ to, children, onClick, ...rest }: {
      to: string
      children: ReactNode
      onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
      [key: string]: unknown
    }) => (
      <a
        href={String(to)}
        onClick={(event) => {
          event.preventDefault()
          onClick?.(event)
        }}
        {...rest}
      >
        {children}
      </a>
    ),
  }
})

vi.mock('../lib/session-server', () => ({ logoutRequest: mocks.logoutRequest }))
vi.mock('../lib/auth-client', () => ({ clearAccessToken: mocks.clearAccessToken }))

import AccountMenu from './AccountMenu'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function renderMenu() {
  return render(
    <MockedProvider mocks={[]}>
      <AccountMenu displayName="Rojame" username="rojame" />
    </MockedProvider>,
  )
}

function renderMenuWithAvatar() {
  return render(
    <MockedProvider mocks={[]}>
      <AccountMenu
        displayName="Rojame"
        username="rojame"
        avatarUrl="/api/media/42?exp=1&uid=1&sig=abc"
      />
    </MockedProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.location.pathname = '/'
  mocks.logoutRequest.mockResolvedValue({ ok: true })
})

describe('AccountMenu', () => {
  it('shows the admin entry only for admins', () => {
    const { unmount } = renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.queryByRole('menuitem', { name: 'Admin' })).not.toBeInTheDocument()
    unmount()

    render(
      <MockedProvider mocks={[]}>
        <AccountMenu displayName="Rojame" username="rojame" isAdmin />
      </MockedProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Admin' }))
    expect(mocks.navigate).toHaveBeenCalledWith({ to: '/admin' })
  })

  it('starts closed with a labelled trigger', () => {
    renderMenu()

    const trigger = screen.getByRole('button', { name: 'Account menu' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('menuitem', { name: /Settings/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /Sign out/ })).not.toBeInTheDocument()
  })

  it('clears the cached identity on sign-out', async () => {
    window.localStorage.setItem('chafgram.viewer', JSON.stringify({ username: 'noface', displayName: 'No Face' }))
    mocks.logoutRequest.mockResolvedValue({ ok: true })
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/ }))

    await waitFor(() => expect(window.localStorage.getItem('chafgram.viewer')).toBeNull())
  })

  it('renders the member avatar image when a signed url is available', () => {
    const { container } = renderMenuWithAvatar()

    const image = container.querySelector('img[src="/api/media/42?exp=1&uid=1&sig=abc"]')
    expect(image).not.toBeNull()
    expect(image).toHaveAttribute('alt', 'Rojame')
  })

  it('falls back to the initials without an avatar url', () => {
    const { container } = renderMenu()

    expect(container.querySelector('img[alt="Rojame"]')).toBeNull()
    expect(container.querySelector('[data-slot="avatar-fallback"]')).toHaveTextContent('R')
  })

  it('keeps the same tint when the display name changes but the username does not', () => {
    const { container, unmount } = render(<AccountMenu displayName="Old Name" username="noface" />)
    const tint = (container.querySelector('[data-slot="avatar-fallback"]') as HTMLElement).style.backgroundColor
    unmount()

    const renamed = render(<AccountMenu displayName="New Name" username="noface" />)
    const fallback = renamed.container.querySelector('[data-slot="avatar-fallback"]') as HTMLElement
    expect(fallback.style.backgroundColor).toBe(tint)
    expect(fallback).toHaveTextContent('N')

    renamed.unmount()
    const other = render(<AccountMenu displayName="New Name" username="dara" />)
    const otherFallback = other.container.querySelector('[data-slot="avatar-fallback"]') as HTMLElement
    expect(otherFallback.style.backgroundColor).not.toBe(tint)
  })

  it('opens the settings dialog instead of navigating', async () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Settings/ }))

    expect(await screen.findByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: /Settings/ })).not.toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('opens the menu with only Settings and Sign out', () => {
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))

    expect(screen.getByRole('button', { name: 'Account menu' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Account menu options')).toHaveAttribute('data-slot', 'dropdown-menu-content')
    expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /Sign out/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /profile/i })).not.toBeInTheDocument()
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Account menu' })

    fireEvent.click(trigger)
    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.queryByRole('menuitem', { name: /Settings/ })).not.toBeInTheDocument()
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('closes on a pointerdown outside the menu', () => {
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.pointerDown(document.body)

    expect(screen.queryByRole('menuitem', { name: /Settings/ })).not.toBeInTheDocument()
  })

  it('keeps the menu open for a pointerdown inside it', () => {
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: /Settings/ }))

    expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeInTheDocument()
  })

  it('closes when the Settings link is activated', () => {
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Settings/ }))

    expect(screen.queryByRole('menuitem', { name: /Settings/ })).not.toBeInTheDocument()
  })

  it('shows only the avatar when collapsed', () => {
    render(<AccountMenu displayName="Rojame" username="rojame" collapsed />)

    const trigger = screen.getByRole('button', { name: 'Account menu' })
    expect(trigger).toBeInTheDocument()
    expect(screen.queryByText('Rojame')).not.toBeInTheDocument()
    expect(screen.queryByText('@rojame')).not.toBeInTheDocument()

    fireEvent.click(trigger)
    expect(screen.getByLabelText('Account menu options')).toHaveClass('w-56')
    expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /Sign out/ })).toBeInTheDocument()
  })

  it('closes when the route changes while open', () => {
    const view = renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    mocks.location.pathname = '/settings'
    view.rerender(<AccountMenu displayName="Rojame" username="rojame" />)

    expect(screen.queryByRole('menuitem', { name: /Settings/ })).not.toBeInTheDocument()
  })

  it('fires one logout for rapid clicks and clears the token after success', async () => {
    const gate = deferred<{ ok: boolean }>()
    mocks.logoutRequest.mockReturnValue(gate.promise)
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    const signOut = screen.getByRole('menuitem', { name: /Sign out/ })
    fireEvent.click(signOut)
    fireEvent.click(signOut)

    expect(mocks.logoutRequest).toHaveBeenCalledTimes(1)
    expect(mocks.logoutRequest).toHaveBeenCalledWith({})
    expect(signOut).toBeDisabled()
    expect(signOut).toHaveTextContent('Signing out…')
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeDisabled()
    expect(mocks.clearAccessToken).not.toHaveBeenCalled()

    gate.resolve({ ok: true })
    await waitFor(() => expect(mocks.clearAccessToken).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('menuitem', { name: /Sign out/ })).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('menuitem', { name: /Sign out/ })).toHaveTextContent('Sign out')
  })

  it('clears the token and re-enables the menu when logout fails', async () => {
    mocks.logoutRequest.mockRejectedValue(new Error('offline'))
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/ }))

    await waitFor(() => expect(mocks.clearAccessToken).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(screen.getByRole('menuitem', { name: /Sign out/ })).not.toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('menuitem', { name: /Settings/ })).not.toHaveAttribute('aria-disabled')
  })
})
