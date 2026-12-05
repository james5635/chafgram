/**
 * Profile field rules shared by the Edit Profile dialog and onboarding.
 * Limits mirror the backend (Validation / MemberService).
 */

export const LINK_PATTERN = /^https?:\/\/\S+$/i
export const MAX_BIO = 160
export const MAX_LOCATION = 100
export const MAX_SKILLS = 20
export const MAX_SKILL_LENGTH = 30

export type SkillError = 'limit' | 'length' | null

/** Trim and append a skill; duplicates (case-insensitive) keep the first entry. */
export function addSkill(skills: string[], raw: string): { skills: string[]; error: SkillError } {
  const trimmed = raw.trim()
  if (!trimmed) return { skills, error: null }
  if (trimmed.length > MAX_SKILL_LENGTH) return { skills, error: 'length' }
  if (skills.length >= MAX_SKILLS) return { skills, error: 'limit' }
  if (skills.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
    return { skills, error: null }
  }
  return { skills: [...skills, trimmed], error: null }
}

export function removeSkill(skills: string[], skill: string): string[] {
  return skills.filter((item) => item !== skill)
}
