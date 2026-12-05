import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing/react'

// ThemeToggle reads localStorage/matchMedia; the panel test only checks composition.
vi.mock('./ThemeToggle', () => ({
  default: () => <button type="button">Theme mode</button>,
}))

import SettingsPanel from './SettingsPanel'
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

const meMock = { request: { query: MeDocument }, result: { data: { me: MEMBER } } }

function renderPanel(extraMocks: unknown[] = []) {
  return render(
    <MockedProvider mocks={[meMock, meMock, ...(extraMocks as never[])]}>
      <I18nProvider>
        <SettingsPanel />
      </I18nProvider>
    </MockedProvider>,
  )
}

describe('SettingsPanel', () => {
  it('renders appearance, language and three labelled notification toggles', () => {
    renderPanel()

    expect(screen.getByText('Appearance')).toBeInTheDocument()
    expect(screen.getByText('Language')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Theme mode' })).toBeInTheDocument()
    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(3)
    for (const checkbox of checkboxes) {
      expect(checkbox).toHaveAttribute('data-slot', 'checkbox')
    }
  })

  it('has no passkeys section', () => {
    renderPanel()

    expect(screen.queryByText('Passkeys')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add a passkey' })).not.toBeInTheDocument()
  })

  it('switches the language immediately and persists it', async () => {
    renderPanel([{
      request: { query: SetLanguageDocument, variables: { language: 'ja' } },
      result: { data: { setLanguage: { __typename: 'Member', language: 'ja' } } },
    }])

    await userEvent.click(await screen.findByRole('button', { name: '日本語' }))

    await waitFor(() => expect(document.documentElement.lang).toBe('ja'))
    expect(await screen.findByText('言語')).toBeInTheDocument()
    localStorage.clear()
  })

  it('rolls back and shows an error when saving fails', async () => {
    renderPanel([{
      request: { query: SetLanguageDocument, variables: { language: 'ja' } },
      error: new Error('offline'),
    }])

    await userEvent.click(await screen.findByRole('button', { name: '日本語' }))

    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your language. Please try again.')
    localStorage.clear()
  })
})
