import { gql } from 'postgraphile/utils'

const RESOLVE_ARGS = `
  """
  Which variant to read per document; now and no pins when omitted.
  """
  context: DocumentVariantContextInput
  """
  Live content (the default) or, with \`false\`, the drafts of every variant, which needs \`content_read\`.
  """
  published: Boolean = true
  """
  Draft reads only: nested symbols inline their live content, for documents that never publish themselves (templates).
  """
  publishedSymbols: Boolean
`

export const resolveDocumentTypeDefs = gql`
  extend type Query {
    """
    Resolves a page by its URL slug path (e.g. \`products/widgets\`) to its
    published mirror row. Requires the \`content_read_published\` permission.
    Use the \`resolvedDocument\` field to get the fully assembled page content
    with all symbols inlined.
    """
    resolvePublishedPage(slugPath: String!): PublishedTree

    """
    Resolves a page by its draft URL slug path. Requires authentication.
    """
    resolvePage(slugPath: String!): DocumentTree

    """
    Resolves a symbol by its live path (e.g. \`navigation/header\`) to its
    published mirror row, so draft renames, moves and deletes apply only once
    published. Readable with \`content_read\` or \`content_read_published\`.
    """
    resolvePublishedSymbol(slugPath: String!): PublishedSymbolTree

    """
    Resolves a symbol by its path. Requires authentication.
    """
    resolveSymbol(slugPath: String!): SymbolTree
  }

  extend type Document {
    """
    The fully resolved content of this document as JSON, with all \`$symbol-ref\`
    nodes replaced inline recursively. The document and every nested symbol show
    the variant \`context\` picks, like \`resolvedVariant\`. Null when unreadable,
    empty or when no variant matches. Only computed when requested.
    """
    resolvedDocument(${RESOLVE_ARGS}): JSON

    """
    Document IDs of every symbol embedded transitively in this document's
    resolved content.
    """
    inlinedSymbolIds(${RESOLVE_ARGS}): [UUID!]!
  }

  extend type PageNode {
    """
    The fully resolved document content as JSON. All \`$symbol-ref\` nodes are
    replaced inline with the referenced symbol's content, recursively. Only
    computed when requested.
    """
    resolvedDocument(${RESOLVE_ARGS}): JSON

    """
    Document IDs of every symbol embedded in this page's resolved
    document, transitively. Use as Next.js cache tags so symbol
    republishes invalidate embedding pages automatically.
    """
    inlinedSymbolIds(${RESOLVE_ARGS}): [UUID!]!
  }

  extend type Symbol {
    """
    The fully resolved symbol content as JSON. Nested symbol references are
    inlined recursively. Only computed when requested.
    """
    resolvedDocument(${RESOLVE_ARGS}): JSON

    """
    Document IDs of every symbol embedded transitively in this symbol's
    resolved content. Tag-equivalent of PageNode.inlinedSymbolIds.
    """
    inlinedSymbolIds(${RESOLVE_ARGS}): [UUID!]!
  }

  extend type PublishedSymbolTree {
    """
    Resolved symbol content for the published row. Returns null for folder
    rows (no document_id).
    """
    resolvedDocument(${RESOLVE_ARGS}): JSON

    """
    Document IDs of every symbol embedded transitively in this symbol's
    resolved content. Empty for folder rows.
    """
    inlinedSymbolIds(${RESOLVE_ARGS}): [UUID!]!
  }

  extend type PublishedTree {
    """
    Resolved document content for the published row. Returns null for
    folder rows (no document_id).
    """
    resolvedDocument(${RESOLVE_ARGS}): JSON

    """
    Document IDs of every symbol embedded transitively in this row's
    resolved content. Empty for folder rows.
    """
    inlinedSymbolIds(${RESOLVE_ARGS}): [UUID!]!
  }
`
