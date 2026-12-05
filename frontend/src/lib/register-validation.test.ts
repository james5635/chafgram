import { describe, expect, it } from 'vitest'
import { isEmailValid, isPasswordValid, isUsernameValid, passwordStrength } from './register-validation'

describe('isUsernameValid', () => {
  it('accepts 3-30 lowercase chars starting alphanumeric', () => {
    expect(isUsernameValid('rojame')).toBe(true)
    expect(isUsernameValid('ro-jame1')).toBe(true)
    expect(isUsernameValid('ROJAME')).toBe(true)
    expect(isUsernameValid('ab-')).toBe(true) // backend allows a trailing hyphen
  })

  it('rejects short, leading-dash and too-long names', () => {
    expect(isUsernameValid('ab')).toBe(false)
    expect(isUsernameValid('-ab')).toBe(false)
    expect(isUsernameValid('a'.repeat(30))).toBe(true)
    expect(isUsernameValid('a'.repeat(31))).toBe(false)
    expect(isUsernameValid('has space')).toBe(false)
  })
})

describe('isEmailValid', () => {
  it('accepts a basic address and rejects a malformed one', () => {
    expect(isEmailValid('james@example.com')).toBe(true)
    expect(isEmailValid('not-an-email')).toBe(false)
    expect(isEmailValid('a@b')).toBe(false)
  })
})

describe('isPasswordValid', () => {
  it('requires 8+ chars with a digit and a symbol', () => {
    expect(isPasswordValid('Passw0rd!')).toBe(true)
    expect(isPasswordValid('Abc!123')).toBe(false) // 7 chars
    expect(isPasswordValid('password!')).toBe(false) // no digit
    expect(isPasswordValid('password1')).toBe(false) // no symbol
  })
})

describe('passwordStrength', () => {
  it('rates from length and character classes', () => {
    expect(passwordStrength('abc')).toBe('weak')
    expect(passwordStrength('abcdefg1')).toBe('medium')
    expect(passwordStrength('Abcdefg1!longer')).toBe('strong')
  })
})
