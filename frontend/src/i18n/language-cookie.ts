import type { Language } from './dictionaries'

export const LANGUAGE_COOKIE = 'chafgram_language'

/** Pure parser so both SSR and the browser resolve the same initial language. */
export function parseLanguageCookie(cookieHeader: string | null | undefined): Language | null {
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(';')) {
    const [name, value] = part.trim().split('=')
    if (name === LANGUAGE_COOKIE && (value === 'en' || value === 'ja')) return value
  }
  return null
}
