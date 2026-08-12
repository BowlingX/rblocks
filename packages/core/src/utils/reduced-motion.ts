export function prefersReducedMotion(
  win: (Window & typeof globalThis) | null = globalThis.window ?? null,
) {
  return win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
