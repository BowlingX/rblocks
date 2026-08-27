import { workspaceBasePath } from '@rblocks/core/app/routes/editor/workspace-path.js'
import { PREVIEW_SEGMENT } from '@rblocks/core/app/routes/editor/workspace-splat.js'
import { buildPreviewSearch } from '@rblocks/core/app/routes/preview/preview-search.js'

import { type TreeKind, workspaceKindOf } from '#tools/tree-kind.js'

import type { DocumentSnapshotArgs } from './target.js'

/** Mirrors the editor's hash routes: `#/documents/<row>/preview?v=&source=live&at=`. */
export function editorPreviewUrl(
  editorUrl: string,
  tree: TreeKind,
  rowId: string,
  snapshot: DocumentSnapshotArgs,
) {
  const base = workspaceBasePath(workspaceKindOf(tree), rowId)
  const search = buildPreviewSearch({
    variantId: snapshot.variantId,
    live: snapshot.variantId === null || snapshot.publishedSymbols === true,
    at: snapshot.at,
  })
  return `${editorUrl}#${base}/${PREVIEW_SEGMENT}${search}`
}
