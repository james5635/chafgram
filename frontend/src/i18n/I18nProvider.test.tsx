import { MockedProvider } from '@apollo/client/testing/react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MeDocument } from '../generated/graphql'
import { I18nProvider, useI18n } from './I18nProvider'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'rojame',
  displayName: 'Rojame',
  bio: null,
  avatarMediaId: null,
  role: 'MEMBER',
  status: 'ACTIVE',
  language: 'ja',
  followerCount: 1,
  followingCount: 2,
  isFollowing: false,
}

function Probe() {
  const { language, setLanguage, t } = useI18n()
  return (
    <div>
      <span data-testid="language">{language}</span>
      <span data-testid="label">{t('settings.language')}</span>
      <button type="button" onClick={() => setLanguage('en')}>Use English</button>
    </div>
  )
}

function renderProvider(meLanguage: string | null = null, stored = 'ja') {
  localStorage.setItem('language', stored)
  return render(
    <MockedProvider mocks={meLanguage ? [{ request: { query: MeDocument }, result: { data: { me: { ...MEMBER, language: meLanguage } } } }] : []}>
      <I18nProvider><Probe /></I18nProvider>
    </MockedProvider>,
  )
}

describe('I18nProvider', () => {
  it('uses the stored language before sign-in and sets <html lang>', async () => {
    renderProvider()
    expect(screen.getByTestId('language')).toHaveTextContent('ja')
    expect(screen.getByTestId('label')).toHaveTextContent('言語')
    expect(document.documentElement.lang).toBe('ja')
  })

  it('updates immediately when the language changes', async () => {
    renderProvider()
    fireEvent.click(screen.getByRole('button', { name: 'Use English' }))
    expect(screen.getByTestId('language')).toHaveTextContent('en')
    expect(screen.getByTestId('label')).toHaveTextContent('Language')
    expect(document.documentElement.lang).toBe('en')
    expect(localStorage.getItem('language')).toBe('en')
  })

  it('lets the signed-in member override the stored browser language', async () => {
    renderProvider('ja', 'en')
    await waitFor(() => expect(screen.getByTestId('language')).toHaveTextContent('ja'))
    expect(localStorage.getItem('language:session')).toBe('ja')
    expect(localStorage.getItem('language')).toBe('en')
  })

  it('falls back to the untouched browser language on sign-out', async () => {
    renderProvider('ja', 'en')
    await screen.findByTestId('language')
    act(() => window.dispatchEvent(new Event('signed-out')))
    expect(screen.getByTestId('language')).toHaveTextContent('en')
    expect(localStorage.getItem('language:session')).toBeNull()
  })
})
