/**
 * Four sizes, two weights — hierarchy comes from size/weight/opacity, not from bolding everything.
 * `hero` is a deliberate one-off, used only for the "DentCura" wordmark on the login screen.
 */
export const type = {
  xs: { fontSize: 12, fontWeight: '600' as const, letterSpacing: 0.2 },
  sm: { fontSize: 14, fontWeight: '400' as const },
  base: { fontSize: 16, fontWeight: '400' as const },
  lg: { fontSize: 20, fontWeight: '600' as const },
  hero: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.3 },
} as const;

export const weight = {
  regular: '400' as const,
  semibold: '600' as const,
};
