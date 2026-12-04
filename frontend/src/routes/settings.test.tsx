import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing/react'
import type { ReactNode } from 'react'

// TanStack Router's Link needs router context; render it as a plain anchor.
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/settings' }),
    useNavigate: () => vi.fn(),
    Link: ({ to, children, ...rest }: { to: string; children: ReactNode; [key: string]: unknown }) => (
      <a href={String(to)} {...rest}>{children}</a>
    ),
  }
})

// ThemeToggle reads localStorage/matchMedia; the passkey check does not need it.
vi.mock('../components/ThemeToggle', () => ({
  default: () => <button type="button">Theme mode</button>,
}))

import { Settings } from './settings'
import { MeDocument, SetLanguageDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice Admin',
  bio: null,
  avatarMediaId: null,
  role: 'ADMIN',
  status: 'ACTIVE',
  language: 'en',
  followerCount: 0,
  followingCount: 0,
  isFollowing: false,
}

function renderSettings() {
  return render(
    <MockedProvider mocks={[
      { request: { query: MeDocument }, result: { data: { me: MEMBER } } },
    ]}>
      <Settings />
    </MockedProvider>,
  )
}

describe('Settings screen without passkeys', () => {
  it('keeps three labelled checkbox controls', () => {
    renderSettings()

    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(3)
    for (const checkbox of checkboxes) {
      expect(checkbox).toHaveAttribute('data-slot', 'checkbox')
    }
    for (const checkbox of checkboxes) {
      expect(checkbox).toHaveAttribute('data-slot', 'checkbox')
    }
    expect(screen.getByRole('button', { name: 'English' })).toHaveClass(
      'aria-pressed:bg-[var(--brand-light)]',
    )
  })

  it('does not show a passkeys section', () => {
    renderSettings()

    expect(screen.queryByText('Passkeys')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add a passkey' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove passkey' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByText('Appearance')).toBeInTheDocument()
  })

  it('renders the shared navigation rail', () => {
    renderSettings()

    expect(screen.getByRole('complementary', { name: 'Main navigation' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Chafgram home' })).toBeInTheDocument()
  })

  it('changes the language to Japanese immediately', async () => {
    const meMock = { request: { query: MeDocument }, result: { data: { me: MEMBER } } }
    const setLanguageMock = {
      request: { query: SetLanguageDocument, variables: { language: 'ja' } },
      result: { data: { setLanguage: { __typename: 'Member', language: 'ja' } } },
    }
    render(
      <MockedProvider mocks={[meMock, meMock, setLanguageMock]}>
        <I18nProvider><Settings /></I18nProvider>
      </MockedProvider>,
    )

    await userEvent.click(await screen.findByRole('button', { name: '日本語' }))

    await waitFor(() => expect(document.documentElement.lang).toBe('ja'))
    expect(await screen.findByText('言語')).toBeInTheDocument()
  })

  it('switches language before the mutation resolves', async () => {
    const meMock = { request: { query: MeDocument }, result: { data: { me: MEMBER } } }
    render(
      <MockedProvider mocks={[meMock, meMock, {
        request: { query: SetLanguageDocument, variables: { language: 'ja' } },
        result: { data: { setLanguage: { __typename: 'Member', language: 'ja' } } },
        delay: 1000,
      }]}>
        <I18nProvider><Settings /></I18nProvider>
      </MockedProvider>,
    )

    await userEvent.click(await screen.findByRole('button', { name: '日本語' }))
    expect(document.documentElement.lang).toBe('ja')
    expect(screen.getByText('言語')).toBeInTheDocument()
    localStorage.clear()
  })

  it('rolls back and shows an error when saving fails', async () => {
    const meMock = { request: { query: MeDocument }, result: { data: { me: MEMBER } } }
    render(
      <MockedProvider mocks={[meMock, meMock, {
        request: { query: SetLanguageDocument, variables: { language: 'ja' } },
        error: new Error('offline'),
      }]}>
        <I18nProvider><Settings /></I18nProvider>
      </MockedProvider>,
    )

    await userEvent.click(await screen.findByRole('button', { name: '日本語' }))
    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your language. Please try again.')
    localStorage.clear()
  })
})
