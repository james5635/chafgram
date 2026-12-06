/** Theme choices: three modes plus four curated dark variants. */

export const THEME_CHOICES = [
  'auto',
  'light',
  'dark',
  'github-dark',
  'one-dark-pro',
  'vscode-dark',
  'monokai',
] as const

export type ThemeChoice = (typeof THEME_CHOICES)[number]

export const DARK_VARIANTS = ['dark', 'github-dark', 'one-dark-pro', 'vscode-dark', 'monokai'] as const
export type DarkVariant = (typeof DARK_VARIANTS)[number]

export const THEME_STORAGE_KEY = 'theme'

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === 'string' && (THEME_CHOICES as readonly string[]).includes(value)
}

export function readTheme(storage: Pick<Storage, 'getItem'>): ThemeChoice {
  const stored = storage.getItem(THEME_STORAGE_KEY)
  return isThemeChoice(stored) ? stored : 'auto'
}

/** Auto follows the system; Light is light; Dark and every variant are dark. */
export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): 'light' | 'dark' {
  if (choice === 'light') return 'light'
  if (choice === 'auto') return prefersDark ? 'dark' : 'light'
  return 'dark'
}

/**
 * Applies the choice to the document root. `data-theme` stays off for Auto so the
 * `prefers-color-scheme` block owns it; variants set it to their own name.
 */
export function applyTheme(
  choice: ThemeChoice,
  prefersDark: boolean,
  root: HTMLElement = document.documentElement,
): void {
  const resolved = resolveTheme(choice, prefersDark)
  root.classList.remove('light', 'dark')
  root.classList.add(resolved)
  if (choice === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
  root.style.colorScheme = resolved
}
