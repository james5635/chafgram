import { describe, expect, it } from 'vitest'
import { addSkill, MAX_SKILLS, removeSkill } from './profile-form'

describe('addSkill', () => {
  it('trims, rejects blanks and dedupes case-insensitively keeping the first', () => {
    expect(addSkill([], '  ')).toEqual({ skills: [], error: null })
    expect(addSkill([], ' React ')).toEqual({ skills: ['React'], error: null })
    expect(addSkill(['React'], 'react')).toEqual({ skills: ['React'], error: null })
    expect(addSkill(['React', 'Java'], 'REACT')).toEqual({ skills: ['React', 'Java'], error: null })
  })

  it('reports the length limit at 31 chars and the count limit at 21 skills', () => {
    expect(addSkill([], 'a'.repeat(31)).error).toBe('length')
    const full = Array.from({ length: MAX_SKILLS }, (_, index) => `skill-${index}`)
    expect(addSkill(full, 'one-more').error).toBe('limit')
  })
})

describe('removeSkill', () => {
  it('removes only the exact skill', () => {
    expect(removeSkill(['React', 'react', 'Java'], 'React')).toEqual(['react', 'Java'])
  })
})
