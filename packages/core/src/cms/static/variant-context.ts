/** Which variant a read shows per document: the one serving at `at` (now by default), unless `variants` pins one of the document's own. */
export interface VariantContext {
  at?: Date | string | null
  /** Up to 100 variant ids that win for their own document, regardless of their window. */
  variants?: readonly string[]
}

/** The context as GraphQL input, the same for every context that picks the same variants. */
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
