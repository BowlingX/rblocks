import { gql } from 'postgraphile/utils'

export const resolveDocumentTypeDefs = gql`
  extend type Query {
    """
    Resolves a page by its URL slug path (e.g. \`products/widgets\`).
    Returns the published mirror row at the given moment. Requires the
    \`content_read_published\` permission. Use the \`resolvedDocument\` field
    to get the fully assembled page content with all symbols inlined.
    """
    resolvePublishedPage(slugPath: String!, at: Datetime): PublishedTree

    """
    Resolves a page by its URL slug path. Returns the current draft of the
    named variant (defaults to the baseline). Requires authentication.
    Falls back to published content for symbols.
    """
    resolvePage(slugPath: String!, variantId: UUID): DocumentTree

    """
    Resolves a symbol by its path (e.g. \`navigation/header\`). Returns the
    symbol whose resolved content reflects the published version at the given
    moment. Symbols have no published tree mirror, so the row is read from the
    draft symbol tree; readable with \`content_read\` or \`content_read_published\`
    so the public renderer can resolve layout symbols by slug.
    """
    resolvePublishedSymbol(slugPath: String!, at: Datetime): SymbolTree

    """
    Resolves a symbol by its path. Returns the current draft of the named variant
    (defaults to the baseline). Requires authentication.
    """
    resolveSymbol(slugPath: String!, variantId: UUID): SymbolTree
  }

  extend type Document {
    """
    The fully resolved content of this document as JSON, with all \`$symbol-ref\`
    nodes replaced inline recursively. With \`variantId\`, returns that draft
    variant; nested symbols resolve to their variant active at \`at\` (else their
    baseline). With \`publishedSymbols\` (draft mode only) nested symbols inline
    their published content instead, for documents that never publish themselves
    (templates). Null when unreadable or empty. Only computed when requested.
    """
    resolvedDocument(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): JSON

    """
    Document IDs of every symbol embedded transitively in this document's
    resolved content.
    """
    inlinedSymbolIds(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): [UUID!]!
  }

  extend type PageNode {
    """
    The fully resolved document content as JSON. All \`$symbol-ref\` nodes are
    replaced inline with the referenced symbol's content, recursively. \`at\`
    selects the variant window: in published mode for the page and all nested
    symbols, in draft mode (\`variantId\` given) for nested symbols only.
    \`publishedSymbols\` applies in draft mode only and inlines published
    symbol content instead. Only computed when requested.
    """
    resolvedDocument(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): JSON

    """
    Document IDs of every symbol embedded in this page's resolved
    document, transitively. Use as Next.js cache tags so symbol
    republishes invalidate embedding pages automatically.
    """
    inlinedSymbolIds(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): [UUID!]!
  }

  extend type Symbol {
    """
    The fully resolved symbol content as JSON. Nested symbol references are
    inlined recursively. \`publishedSymbols\` applies in draft mode only and
    inlines published symbol content instead. Only computed when requested.
    """
    resolvedDocument(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): JSON

    """
    Document IDs of every symbol embedded transitively in this symbol's
    resolved content. Tag-equivalent of PageNode.inlinedSymbolIds.
    """
    inlinedSymbolIds(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): [UUID!]!
  }

  extend type PublishedTree {
    """
    Resolved document content for the published row. Returns null for
    folder rows (no document_id). \`publishedSymbols\` applies in draft mode
    only (\`variantId\` given) and inlines published symbol content instead.
    """
    resolvedDocument(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): JSON

    """
    Document IDs of every symbol embedded transitively in this row's
    resolved content. Empty for folder rows.
    """
    inlinedSymbolIds(
      at: Datetime
      variantId: UUID
      publishedSymbols: Boolean
    ): [UUID!]!
  }
`
