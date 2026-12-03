import { describe, expect, it } from 'vitest'
import { parseLanguageCookie } from './language-cookie'

describe('parseLanguageCookie', () => {
  it('reads the language cookie alongside other cookies', () => {
    expect(parseLanguageCookie('theme=dark; chafgram_language=ja; other=1')).toBe('ja')
  })

  it('ignores missing or invalid values', () => {
    expect(parseLanguageCookie(null)).toBeNull()
    expect(parseLanguageCookie('chafgram_language=fr')).toBeNull()
  })
})
