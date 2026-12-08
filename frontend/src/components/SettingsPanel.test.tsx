import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider } from '@apollo/client/testing/react'

import SettingsPanel from './SettingsPanel'
import { CloseFriendsDocument, MeDocument, SetLanguageDocument, UpdateWorkspaceDocument, WorkspaceDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice Admin',
  bio: null,
  location: null,
  link: null,
  skills: [],
  avatarMediaId: null,
  avatarUrl: null,
  role: 'admin',
  status: 'ACTIVE',
  language: 'en',
  followerCount: 0,
  followingCount: 0,
  isFollowing: false,
  createdAt: '2024-03-01T00:00:00Z',
}

const WORKSPACE = {
  __typename: 'Workspace' as const,
  name: 'Chafgram',
  slug: 'chafgram',
  primaryColor: null,
  logoMediaId: null,
  storyTtlHours: 24,
  storyAutoAdvanceSeconds: 5,
}

function renderPanel(extraMocks: unknown[] = [], me = MEMBER) {
  const currentMeMock = { request: { query: MeDocument }, result: { data: { me } } }
  return render(
    <MockedProvider mocks={[currentMeMock, currentMeMock, currentMeMock, ...(extraMocks as never[])]}>
      <I18nProvider>
        <SettingsPanel />
      </I18nProvider>
    </MockedProvider>,
  )
}

describe('SettingsPanel', () => {
  it('lets an admin save story durations', async () => {
    renderPanel([
      { request: { query: WorkspaceDocument }, result: { data: { workspace: WORKSPACE } } },
      {
        request: {
          query: UpdateWorkspaceDocument,
          variables: { storyTtlHours: 48, storyAutoAdvanceSeconds: 5 },
        },
        result: { data: { updateWorkspace: { ...WORKSPACE, storyTtlHours: 48 } } },
      },
    ])

    fireEvent.click(await screen.findByRole('tab', { name: 'Workspace' }))
    fireEvent.change(await screen.findByLabelText('Story expiry (hours)'), { target: { value: '48' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Workspace settings saved')).toBeInTheDocument()
  })

  it('hides the workspace tab from members', async () => {
    renderPanel([], { ...MEMBER, role: 'member' })
    await screen.findByRole('tab', { name: 'General' })
    expect(screen.queryByRole('tab', { name: 'Workspace' })).not.toBeInTheDocument()
  })

  it('opens the privacy tab with the close friends manager', async () => {
    renderPanel([{ request: { query: CloseFriendsDocument }, result: { data: { closeFriends: [] } } }])

    fireEvent.click(screen.getByRole('tab', { name: 'Privacy' }))

    expect(await screen.findByText('Close Friends')).toBeInTheDocument()
  })

  it('opens on General with the member identity and the section nav', async () => {
    renderPanel()

    for (const name of ['General', 'Appearance', 'Language', 'Notifications']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument()
    }
    expect(await screen.findByText('Alice Admin')).toBeInTheDocument()
    expect(screen.getByText('@alice')).toBeInTheDocument()
    expect(screen.getByText('admin')).toBeInTheDocument()
  })

  it('gives every section nav item an icon', () => {
    renderPanel()

    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.querySelector('svg')).not.toBeNull()
      expect(tab.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  it('opens the theme picker from Appearance', async () => {
    renderPanel()

    await userEvent.click(screen.getByRole('tab', { name: 'Appearance' }))
    await userEvent.click(screen.getByRole('button', { name: 'Change' }))

    expect(await screen.findByRole('dialog', { name: 'Theme' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Monokai' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'VS Code Dark+' })).toBeInTheDocument()
  })

  it('keeps three labelled notification toggles under Notifications', async () => {
    renderPanel()

    await userEvent.click(screen.getByRole('tab', { name: 'Notifications' }))

    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(3)
    for (const checkbox of checkboxes) {
      expect(checkbox).toHaveAttribute('data-slot', 'checkbox')
    }
  })

  it('does not show a passkeys section', () => {
    renderPanel()

    expect(screen.queryByText('Passkeys')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add a passkey' })).not.toBeInTheDocument()
  })

  it('switches the language immediately and persists it', async () => {
    renderPanel([{
      request: { query: SetLanguageDocument, variables: { language: 'ja' } },
      result: { data: { setLanguage: { __typename: 'Member', language: 'ja' } } },
    }])

    await userEvent.click(screen.getByRole('tab', { name: 'Language' }))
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

    await userEvent.click(screen.getByRole('tab', { name: 'Language' }))
    await userEvent.click(await screen.findByRole('button', { name: '日本語' }))

    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your language. Please try again.')
    localStorage.clear()
  })
})
