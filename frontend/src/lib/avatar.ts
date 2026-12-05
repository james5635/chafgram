// Fixed saturation/lightness: at 60%/28% every hue keeps >= 5.06:1 contrast
// against the white initial (worst case: yellow, hue 60).
const AVATAR_SATURATION = 60
const AVATAR_LIGHTNESS = 28

/** A single, uppercase initial for a name — used when there is no avatar image. */
export function avatarInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?'
}

/**
 * Pseudo-random but stable colour for a username (or any identifier): the same
 * value always gets the same hue across the full 360-degree circle, ignoring
 * casing and surrounding space. The contrast of the white initial is safe at
 * every hue because saturation and lightness are fixed.
 */
export function avatarTint(seed: string): string {
  const key = seed.trim().toLowerCase()
  let hash = 2166136261 // FNV-1a spreads short usernames better than a 31-polynomial
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const hue = (hash >>> 0) % 360
  return `hsl(${hue} ${AVATAR_SATURATION}% ${AVATAR_LIGHTNESS}%)`
}
