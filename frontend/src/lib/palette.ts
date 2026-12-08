/**
 * The 60-30-10 palette in TypeScript (design.md §5).
 *
 * CSS code must use the custom properties in `styles.css` instead. This mirror
 * exists only for colours that cannot read CSS variables: data-URI SVG strings
 * and canvas drawing. Keep it in sync with the `--palette-*`, `--tone-*` and
 * `--accent-*` tokens.
 */
export const palette = {
  /** 60% dominant canvas. */
  dominant: '#f8fafc',
  /** 30% secondary ink. */
  secondary: '#0f172a',
  /** 10% accent, reserved for actions. */
  accent: '#2563eb',

  // Dominant ramp (Slate White).
  tone0: '#ffffff',
  tone50: '#f8fafc',
  tone100: '#f1f5f9',
  tone200: '#e2e8f0',
  // Secondary ramp (Deep Charcoal).
  tone500: '#64748b',
  tone600: '#475569',
  tone700: '#334155',
  tone900: '#0f172a',
  // Accent ramp (Royal Blue).
  accent50: '#eff6ff',
  accent100: '#dbeafe',
  accent200: '#bfdbfe',
  accent300: '#93c5fd',
  accent400: '#60a5fa',
  accent500: '#3b82f6',
  accent600: '#2563eb',
  accent700: '#1d4ed8',
} as const
