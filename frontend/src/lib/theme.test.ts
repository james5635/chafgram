import { beforeEach, describe, expect, it } from 'vitest'
import {
  THEME_CHOICES,
  applyTheme,
  isThemeChoice,
  readTheme,
  resolveTheme,
} from './theme'

beforeEach(() => {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.removeAttribute('data-theme')
  root.style.colorScheme = ''
})

describe('theme choices', () => {
  it('accepts every declared choice and rejects anything else', () => {
    for (const choice of THEME_CHOICES) expect(isThemeChoice(choice)).toBe(true)
    expect(isThemeChoice('solarized')).toBe(false)
    expect(isThemeChoice(null)).toBe(false)
    expect(isThemeChoice(42)).toBe(false)
  })

  it('reads a stored choice and falls back to auto', () => {
    expect(readTheme({ getItem: () => 'monokai' })).toBe('monokai')
    expect(readTheme({ getItem: () => 'nope' })).toBe('auto')
    expect(readTheme({ getItem: () => null })).toBe('auto')
  })
})

describe('resolveTheme', () => {
  it('lets Auto follow the system between light and default dark', () => {
    expect(resolveTheme('auto', true)).toBe('dark')
    expect(resolveTheme('auto', false)).toBe('light')
  })

  it('forces light for Light and dark for Dark and every variant', () => {
    expect(resolveTheme('light', true)).toBe('light')
    for (const choice of ['dark', 'github-dark', 'one-dark-pro', 'vscode-dark', 'monokai'] as const) {
      expect(resolveTheme(choice, false)).toBe('dark')
    }
  })
})

describe('applyTheme', () => {
  it('leaves data-theme off in Auto and follows the system class', () => {
    applyTheme('auto', true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('dark')

    applyTheme('auto', false)
    expect(document.documentElement.classList.contains('light')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('sets the variant attribute while staying in dark', () => {
    applyTheme('monokai', false)

    expect(document.documentElement.getAttribute('data-theme')).toBe('monokai')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
  })

  it('sets light explicitly', () => {
    applyTheme('light', true)

    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(document.documentElement.classList.contains('light')).toBe(true)
  })
})
