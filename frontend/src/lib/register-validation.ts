/** Client-side mirror of the backend registration rules (MemberService/Validation). */

const USERNAME = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DIGIT = /\d/
const SYMBOL = /[^A-Za-z0-9]/

/** 3–30 chars, lowercase letters/digits/hyphens, starting with a letter or digit. */
export function isUsernameValid(value: string): boolean {
  return USERNAME.test(value.trim().toLowerCase())
}

export function isEmailValid(value: string): boolean {
  return EMAIL.test(value.trim())
}

/** At least 8 characters with a digit and a symbol (backend policy). */
export function isPasswordValid(value: string): boolean {
  return value.length >= 8 && DIGIT.test(value) && SYMBOL.test(value)
}

export function passwordStrength(value: string): 'weak' | 'medium' | 'strong' {
  const classes = [
    value.length >= 8,
    /[a-z]/.test(value),
    /[A-Z]/.test(value),
    DIGIT.test(value),
    SYMBOL.test(value),
  ].filter(Boolean).length
  if (value.length >= 12 && classes >= 4) return 'strong'
  if (value.length >= 8 && classes >= 2) return 'medium'
  return 'weak'
}
