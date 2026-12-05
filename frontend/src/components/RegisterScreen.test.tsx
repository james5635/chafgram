import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MockedProvider } from '@apollo/client/testing/react'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  registerRequest: vi.fn(),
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
  registerRequest: mocks.registerRequest,
  loginRequest: vi.fn(),
  logoutRequest: vi.fn(),
}))

vi.mock('../lib/auth-client', () => ({
  setAccessToken: mocks.setAccessToken,
  getAccessToken: vi.fn(() => null),
}))

import RegisterScreen from './RegisterScreen'
import { I18nProvider } from '../i18n'

function renderScreen() {
  return render(
    <MockedProvider mocks={[]}>
      <I18nProvider>
        <RegisterScreen />
      </I18nProvider>
    </MockedProvider>,
  )
}

function fillForm(overrides: Partial<Record<string, string>> = {}) {
  const values = {
    username: 'newcomer',
    email: 'newcomer@example.com',
    password: 'Passw0rd!',
    confirm: 'Passw0rd!',
    ...overrides,
  }
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: values.username } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: values.email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: values.password } })
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: values.confirm } })
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('RegisterScreen', () => {
  it('shows field errors for a mismatch and a weak password without submitting', () => {
    renderScreen()
    fillForm({ password: 'weak', confirm: 'different' })

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Use at least 8 characters with a number and a symbol.')).toBeInTheDocument()
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(mocks.registerRequest).not.toHaveBeenCalled()
  })

  it('maps USERNAME_TAKEN and EMAIL_TAKEN to the matching fields', async () => {
    mocks.registerRequest
      .mockResolvedValueOnce({ ok: false, code: 'USERNAME_TAKEN' })
      .mockResolvedValueOnce({ ok: false, code: 'EMAIL_TAKEN' })
    renderScreen()

    fillForm()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Username taken.')).toBeInTheDocument()
    expect(mocks.navigate).not.toHaveBeenCalled()

    fillForm({ username: 'other-name' })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Email already registered.')).toBeInTheDocument()
    expect(mocks.navigate).not.toHaveBeenCalled()
  })

  it('sets the access token and navigates to /onboarding on success', async () => {
    mocks.registerRequest.mockResolvedValue({ ok: true, accessToken: 'access-1' })
    renderScreen()

    fillForm()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: '/onboarding' }))
    expect(mocks.setAccessToken).toHaveBeenCalledWith('access-1')
    expect(mocks.registerRequest).toHaveBeenCalledWith({
      data: { username: 'newcomer', email: 'newcomer@example.com', password: 'Passw0rd!' },
    })
  })

  it('links back to sign in', () => {
    renderScreen()

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })
})
