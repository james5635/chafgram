const KEY = 'chafgram.viewer'

export interface CachedViewer {
  username: string
  displayName: string
}

/** The signed-in member's identity, kept only for instant first paint after a refresh. */
export function readViewer(): CachedViewer | null {
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (
      typeof value === 'object' && value !== null
      && typeof (value as CachedViewer).username === 'string'
      && typeof (value as CachedViewer).displayName === 'string'
    ) {
      return value as CachedViewer
    }
  } catch {
    // Storage disabled or corrupt payload — fall back to the placeholder.
  }
  return null
}

export function saveViewer(viewer: CachedViewer): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(viewer))
  } catch {
    // Storage disabled: the cache is an optimisation, not a requirement.
  }
}

export function clearViewer(): void {
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // Storage disabled: nothing to clear.
  }
}
