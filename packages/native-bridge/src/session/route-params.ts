import type { WorkspaceKind } from '@rblocks/core/app/document-session'

/** What the native page opens, read from its URL: `?node=<treeRowId>&kind=<kind>&variant=<variantId>`. */
export interface NativeRouteParams {
  /** The tree row to open; null opens none. */
  treeRowId: string | null
  /** The tree the row is in; `document` when absent or unknown. */
  kind: WorkspaceKind
  /** The variant to open; null opens the node's default. */
  variantId: string | null
}

const KINDS: readonly WorkspaceKind[] = ['document', 'symbol', 'template']

function kindOf(value: string | null): WorkspaceKind {
  return KINDS.find((kind) => kind === value) ?? 'document'
}

export function readRouteParams(search: string): NativeRouteParams {
  const params = new URLSearchParams(search)
  return {
    treeRowId: params.get('node') || null,
    kind: kindOf(params.get('kind')),
    variantId: params.get('variant') || null,
  }
}
