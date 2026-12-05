import { describe, it, expect } from 'vitest'
import { avatarInitial, avatarTint } from './avatar'

describe('avatarInitial', () => {
  it('uses only the first character, uppercased', () => {
    expect(avatarInitial('dara chan')).toBe('D')
    expect(avatarInitial('  rojame')).toBe('R')
  })

  it('falls back to a question mark for an empty name', () => {
    expect(avatarInitial('')).toBe('?')
    expect(avatarInitial('   ')).toBe('?')
  })
})

describe('avatarTint', () => {
  it('is stable for the same username, ignoring case and surrounding space', () => {
    expect(avatarTint('dara')).toBe(avatarTint('DARA'))
    expect(avatarTint('dara')).toBe(avatarTint('  dara  '))
  })

  it('maps a username to one of the declared avatar tint tokens', () => {
    expect(avatarTint('rojame')).toMatch(/^var\(--avatar-tint-[1-6]\)$/)
  })
})
