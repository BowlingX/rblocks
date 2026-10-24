import type { SchemaRegistry } from './types.js'

import {
  type PageDocumentConfig,
  createMetaOps,
  createPageDocumentContext,
} from './page-document-context.js'
import { createFieldOps, createNodeReadOps } from './page-document-nodes.js'
import {
  createInsertOps,
  createPasteOps,
  createPlacementOps,
  createStructureOps,
} from './page-document-placement.js'
import {
  createSymbolRefOps,
  createSymbolStoreOps,
  createSymbolUnlinkOps,
} from './page-document-symbols.js'
import { createSymbolFromNodeOps } from './symbol-from-node.js'
import { createSymbolRuntime } from './symbol-runtime.js'

export type { PageDocumentConfig }

export function createPageDocument<TRegistry extends SchemaRegistry>(
  config: PageDocumentConfig<TRegistry>,
) {
  const ctx = createPageDocumentContext(config)
  const { ydoc, registry, symbolStore } = ctx
  const symbolRuntime = createSymbolRuntime({
    ydoc,
    selfDocumentId: ctx.selfDocumentId,
    store: symbolStore,
    ownsStore: !config.symbolStore,
    createPage: (symbolYdoc): PageDocument<SchemaRegistry> =>
      createPageDocument({ ydoc: symbolYdoc, registry, symbolStore }),
  })

  let destroyed = false

  /** Releases every observer, the undo manager and the symbol page documents. The Y.Doc stays with its owner; later structure writes throw. */
  function destroy() {
    if (destroyed) return
    destroyed = true
    symbolRuntime.destroy()
    ctx.destroy()
  }

  const doc = {
    tree: ctx.tree,
    ydoc,
    registry,
    undoManager: ctx.undoManager,
    documentId: ctx.selfDocumentId,
    /** Cached reads are stale inside an open transaction. */
    references: ctx.references,
    destroy,
    [Symbol.dispose]: destroy,
    ...createMetaOps(ctx),
    ...createNodeReadOps(ctx),
    ...createFieldOps(ctx),
    ...createPlacementOps(ctx),
    ...createInsertOps(ctx),
    ...createStructureOps(ctx),
    ...createPasteOps(ctx),
    ...createSymbolFromNodeOps(ctx),
    ...createSymbolRefOps(ctx),
    ...createSymbolUnlinkOps(ctx),
    ...createSymbolStoreOps(ctx),
  }

  symbolRuntime.attachRootDoc(doc)

  return doc
}

/**
 * The document plus every symbol document under it. A free function because a
 * member returning `[doc, …]` would make the literal's own type circular.
 */
export function allDocsOf(doc: PageDocument<SchemaRegistry>) {
  return [doc, ...doc.symbolDocs()]
}

export type PageDocument<TRegistry extends SchemaRegistry> = ReturnType<
  typeof createPageDocument<TRegistry>
>
