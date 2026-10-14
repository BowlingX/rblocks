import { workspaceBasePath } from '@rblocks/core/internal/app/routes/editor/workspace-path.js'
import { PREVIEW_SEGMENT } from '@rblocks/core/internal/app/routes/editor/workspace-splat.js'
import { buildPreviewSearch } from '@rblocks/core/internal/app/routes/preview/preview-search.js'

import { type TreeKind, workspaceKindOf } from '#tools/tree-kind.js'

import type { DocumentSnapshotArgs, RenderSource } from './target.js'

/** Mirrors the editor's hash routes: `#/documents/<row>/preview?v=&source=live&at=`. */
export function editorPreviewUrl(
  editorUrl: string,
  tree: TreeKind,
  rowId: string,
  source: RenderSource,
  snapshot: DocumentSnapshotArgs,
) {
  const base = workspaceBasePath(workspaceKindOf(tree), rowId)
  const search = buildPreviewSearch({
    variantId: snapshot.context.variants?.[0] ?? null,
    live: source === 'published',
    at: snapshot.context.at ?? null,
  })
  return `${editorUrl}#${base}/${PREVIEW_SEGMENT}${search}`
}
