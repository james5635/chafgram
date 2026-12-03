import { describe, expect, it } from 'vitest'
import { en, ja } from './dictionaries'

describe('dictionaries', () => {
  it('has identical key sets in English and Japanese', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(ja).sort())
  })

  it('translates the core settings and auth keys', () => {
    expect(en['settings.language']).toBe('Language')
    expect(ja['settings.language']).toBe('言語')
    expect(en['auth.signIn']).toBe('Sign in')
    expect(ja['auth.signIn']).toBe('サインイン')
  })
})
