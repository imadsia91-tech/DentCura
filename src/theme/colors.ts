/**
 * Same brand hue as the desktop app's app.css (teal #0f766e), restructured around a 60/30/10
 * system: ~60% neutral surfaces, ~30% ink text (at varying opacity for hierarchy), ~10% brand
 * accent reserved for calls to action, selection, and things that matter.
 */
export const colors = {
  // 60% — neutral base
  background: '#f7f9f9',
  surface: '#ffffff',
  surfaceSunken: '#eef2f2',
  border: '#e2e8e7',
  borderStrong: '#cfdad9',

  // 30% — ink, as opacities of one near-black so hierarchy comes from weight, not new hues
  textPrimary: 'rgba(16, 24, 23, 0.92)',
  textSecondary: 'rgba(16, 24, 23, 0.62)',
  textTertiary: 'rgba(16, 24, 23, 0.42)',
  onDark: '#ffffff',
  onDarkMuted: 'rgba(255, 255, 255, 0.72)',

  // kept for compatibility with earlier screens
  text: '#101817',
  muted: '#5b6866',

  // 10% — brand accent, used for CTAs, selection, icons — not decoration
  primary: '#0f766e',
  primaryDark: '#0c5a54',
  primaryTint: '#e4f2f0',
  title: '#0f3d3a',
  sideMenu: '#0f3d3a',

  // meaningful-moment colors — reserved for exactly that, never decorative
  danger: '#b91c1c',
  dangerBg: '#fdeceb',
  dangerText: '#9f1b14',
  good: '#15803d',
  bad: '#b91c1c',
  pillOkBg: '#e3f6e9',
  pillOkText: '#166534',
  pillWarnBg: '#fef3c7',
  pillWarnText: '#92400e',

  // a small, calm palette for initials avatars — cycles by name, not random
  avatarPalette: ['#0f766e', '#7c5cbf', '#b45309', '#2563eb', '#be185d', '#0891b2'],
} as const;
