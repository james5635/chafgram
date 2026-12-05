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

  it('uses a full-range hue instead of a fixed palette', () => {
    const hues = new Set<string>()
    for (let i = 0; i < 200; i += 1) {
      const match = /^hsl\((\d+) 60% 28%\)$/.exec(avatarTint(`member-${i}`))
      expect(match).not.toBeNull()
      expect(Number(match![1])).toBeGreaterThanOrEqual(0)
      expect(Number(match![1])).toBeLessThan(360)
      hues.add(match![1])
    }
    // Pseudorandom hues from usernames should spread widely, not repeat a palette.
    expect(hues.size).toBeGreaterThan(150)
  })

  it('keeps the white initial AA-contrasting at every possible hue', () => {
    // hsl(h 60% 28%) from the implementation — verify the guarantee holds for
    // all 360 hues, not just the ones sampled above.
    const relativeLuminance = (hue: number): number => {
      const s = 0.6
      const l = 0.28
      const k = (n: number) => (n + hue / 30) % 12
      const a = s * Math.min(l, 1 - l)
      const channel = (n: number) => {
        const value = l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4)
    }

    for (let hue = 0; hue < 360; hue += 1) {
      const contrast = 1.05 / (relativeLuminance(hue) + 0.05)
      expect(contrast).toBeGreaterThanOrEqual(4.5)
    }
  })
})
