/** Each document shows its variant serving at `at` (default now) unless `variants` pins one of its own. */
export interface VariantContext {
  at?: Date | string | null
  /** Up to 100 variant ids that win for their own document, regardless of their window. */
  variants?: readonly string[]
}

export function variantContextInput(context: VariantContext = {}) {
  return {
    at:
      context.at instanceof Date
        ? context.at.toISOString()
        : (context.at ?? null),
    variants: context.variants?.length
      ? [...new Set(context.variants)].toSorted()
      : null,
  }
}
