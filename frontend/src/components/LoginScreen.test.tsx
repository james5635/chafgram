import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MockedProvider } from '@apollo/client/testing/react'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  loginRequest: vi.fn(),
  setAccessToken: vi.fn(),
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    Link: ({ to, children, ...rest }: { to: string; children: ReactNode; [key: string]: unknown }) => (
      <a href={String(to)} {...rest}>{children}</a>
    ),
  }
})

vi.mock('../lib/session-server', () => ({
  loginRequest: mocks.loginRequest,
  logoutRequest: vi.fn(),
}))

vi.mock('../lib/auth-client', () => ({
  setAccessToken: mocks.setAccessToken,
  getAccessToken: vi.fn(() => null),
}))

import LoginScreen from './LoginScreen'
import { I18nProvider } from '../i18n'
import { WorkspaceDocument } from '../generated/graphql'

const LOGIN_IMAGE = { __typename: 'LoginImage' as const, id: '1', mediaId: '9' }
const WORKSPACE = {
  __typename: 'Workspace' as const,
  name: 'Chafgram',
  slug: 'chafgram',
  primaryColor: null,
  logoMediaId: null,
  storyTtlHours: 24,
  storyAutoAdvanceSeconds: 5,
  loginImages: [] as (typeof LOGIN_IMAGE)[],
  loginImage: null as typeof LOGIN_IMAGE | null,
}
const workspaceMock = (loginImages = WORKSPACE.loginImages, loginImage = WORKSPACE.loginImage) => ({
  request: { query: WorkspaceDocument },
  result: { data: { workspace: { ...WORKSPACE, loginImages, loginImage } } },
})

class ImmediateImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  set src(_value: string) { queueMicrotask(() => this.onload?.()) }
}

function renderLogin(mocks: unknown[] = [workspaceMock()]) {
  return render(<MockedProvider mocks={mocks as never}><LoginScreen /></MockedProvider>)
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('Image', ImmediateImage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Login screen without passkeys', () => {
  it('offers only the password form', async () => {
    renderLogin()

    expect(await screen.findByLabelText('Password')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sign in with passkey/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/Passkey sign-in is not available/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument()
  })

  it('links to registration and no longer mentions invites', async () => {
    renderLogin()

    expect(await screen.findByRole('link', { name: 'Create account' })).toHaveAttribute('href', '/register')
    expect(screen.queryByText(/invite/i)).not.toBeInTheDocument()
  })

  it('stores the returned access token in memory and navigates home on success', async () => {
    mocks.loginRequest.mockResolvedValue({
      ok: true,
      accessToken: 'jwt-access',
      tokenType: 'Bearer',
      expiresIn: 900,
    })
    const user = userEvent.setup()

    renderLogin()
    await user.type(await screen.findByLabelText('Email or username'), 'rojame')
    await user.type(screen.getByLabelText('Password'), 'hunter2')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(mocks.loginRequest).toHaveBeenCalledWith({
      data: { username: 'rojame', password: 'hunter2' },
    })
    expect(mocks.setAccessToken).toHaveBeenCalledWith('jwt-access')
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: '/' }))
  })

  it('does not store a token or navigate when credentials are rejected', async () => {
    mocks.loginRequest.mockResolvedValue({ ok: false, message: 'Wrong credentials' })
    const user = userEvent.setup()

    renderLogin()
    await user.type(await screen.findByLabelText('Email or username'), 'rojame')
    await user.type(screen.getByLabelText('Password'), 'bad')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong credentials')
    expect(mocks.setAccessToken).not.toHaveBeenCalled()
    expect(mocks.navigate).not.toHaveBeenCalled()
  })

  it('blocks the form while signing in and ignores a second rapid submit', async () => {
    const gate = deferred<{
      ok: true
      accessToken: string
      tokenType: string
      expiresIn: number
    }>()
    mocks.loginRequest.mockReturnValue(gate.promise)

    renderLogin()
    await userEvent.type(await screen.findByLabelText('Email or username'), 'rojame')
    await userEvent.type(screen.getByLabelText('Password'), 'hunter2')

    const submit = screen.getByRole('button', { name: 'Continue' })
    fireEvent.click(submit)
    fireEvent.click(submit)

    expect(mocks.loginRequest).toHaveBeenCalledTimes(1)

    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Signing in…')
    const region = submit.closest('[aria-busy="true"]')
    expect(region).not.toBeNull()
    expect(region).toHaveClass('relative')
    expect(region).not.toContainElement(status)
    expect(status.closest('[aria-busy]')).toBeNull()
    expect(status.closest('[inert]')).toBeNull()

    const inertContent = submit.closest('[inert]')
    expect(inertContent).not.toBeNull()
    expect(inertContent).toContainElement(screen.getByLabelText('Email or username'))
    expect(inertContent).not.toContainElement(status)
    expect(submit).toBeDisabled()

    await act(async () => {
      gate.resolve({ ok: true, accessToken: 'jwt-access', tokenType: 'Bearer', expiresIn: 900 })
    })

    expect(mocks.navigate).toHaveBeenCalledWith({ to: '/' })
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(region).toHaveAttribute('aria-busy', 'false')
  })

  it('uses the translucent floating card', async () => {
    renderLogin()

    expect(await screen.findByTestId('login-card')).toHaveClass('login-card')
  })

  it('shows a login background photo when one is configured', async () => {
    renderLogin([workspaceMock([LOGIN_IMAGE], LOGIN_IMAGE)])
    expect(await screen.findByTestId('login-background')).toHaveAttribute('src', '/api/login-images/9')
  })

  it('shows nothing until the chosen photo loads', async () => {
    let resolveImage: (() => void) | null = null
    class PendingImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_value: string) { resolveImage = () => this.onload?.() }
    }
    vi.stubGlobal('Image', PendingImage)
    renderLogin([workspaceMock([LOGIN_IMAGE], LOGIN_IMAGE)])

    await waitFor(() => expect(resolveImage).toBeTypeOf('function'))
    expect(screen.queryByRole('main')).not.toBeInTheDocument()

    act(() => resolveImage!())
    expect(await screen.findByTestId('login-background')).toBeInTheDocument()
  })

  it('falls back to the form when the photo never loads', async () => {
    vi.useFakeTimers()
    class NeverImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_value: string) {}
    }
    vi.stubGlobal('Image', NeverImage)
    renderLogin([workspaceMock([LOGIN_IMAGE], LOGIN_IMAGE)])

    await act(async () => { await vi.advanceTimersByTimeAsync(10_100) })

    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    vi.useRealTimers()
  })

  it('renders the form when the workspace query fails', async () => {
    renderLogin([])

    expect(await screen.findByLabelText('Password')).toBeInTheDocument()
    expect(screen.queryByTestId('login-background')).not.toBeInTheDocument()
  })

  it('renders the sign-in form in Japanese when the language is ja', async () => {
    localStorage.setItem('language', 'ja')
    render(
      <MockedProvider mocks={[workspaceMock()] as never}>
        <I18nProvider><LoginScreen /></I18nProvider>
      </MockedProvider>,
    )

    expect(await screen.findByLabelText('メールまたはユーザー名')).toBeInTheDocument()
    expect(screen.getByLabelText('パスワード')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '続ける' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument()
  })
})
