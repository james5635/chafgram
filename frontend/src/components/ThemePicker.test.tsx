import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { I18nProvider } from '../i18n'
import ThemePicker from './ThemePicker'

function stubMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
}

function renderPicker() {
  return render(
    <MockedProvider mocks={[]}>
      <I18nProvider>
        <ThemePicker open onOpenChange={vi.fn()} />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  localStorage.clear()
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.removeAttribute('data-theme')
  root.style.colorScheme = ''
  stubMatchMedia(false)
})

describe('ThemePicker', () => {
  it('lists all seven options', () => {
    renderPicker()

    for (const name of ['Auto', 'Light', 'Dark', 'GitHub Dark', 'One Dark Pro', 'VS Code Dark+', 'Monokai']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
  })

  it('applies and persists a dark variant immediately', () => {
    renderPicker()

    fireEvent.click(screen.getByRole('button', { name: 'Monokai' }))

    expect(localStorage.getItem('theme')).toBe('monokai')
    expect(document.documentElement.getAttribute('data-theme')).toBe('monokai')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('keeps Auto on the system theme without a variant attribute', () => {
    localStorage.setItem('theme', 'monokai')
    stubMatchMedia(true)
    renderPicker()

    fireEvent.click(screen.getByRole('button', { name: 'Auto' }))

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('follows a theme change from another tab', () => {
    renderPicker()

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'theme', newValue: 'github-dark' }))
    })

    expect(document.documentElement.getAttribute('data-theme')).toBe('github-dark')
    expect(localStorage.getItem('theme')).toBe(null)
  })
})
