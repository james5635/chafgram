import { MockedProvider } from '@apollo/client/testing/react'
import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

// Simulate SSR and the first client render, where browser-only data is not
// available yet and the pre-paint marker must stay in place.
vi.mock('../hooks/useHydrated', () => ({ useHydrated: () => false }))

import { I18nProvider } from './I18nProvider'

describe('I18nProvider pre-paint marker', () => {
  it('does not unhide the page before hydration', () => {
    document.cookie = 'chafgram_language=ja;path=/'
    document.documentElement.setAttribute('data-language-pending', '1')

    render(
      <MockedProvider mocks={[]}>
        <I18nProvider><p>content</p></I18nProvider>
      </MockedProvider>,
    )

    expect(document.documentElement.hasAttribute('data-language-pending')).toBe(true)
  })
})
