import type { WorkspaceKind } from '@rblocks/core/app/document-session'

/** A richtext field of a node. */
export interface RouteField {
  nodeId: string
  fieldPath: string
}

/** What the native page opens, read from its URL: `?node=<treeRowId>&kind=<kind>&variant=<variantId>`, for the full screen editor with `&surface=richtext&target=<nodeId>&field=<fieldPath>`. */
export interface NativeRouteParams {
  /** The tree row to open; null opens none. */
  treeRowId: string | null
  /** The tree the row is in; `document` when absent or unknown. */
  kind: WorkspaceKind
  /** The variant to open; null opens the node's default. */
  variantId: string | null
  /** The field the full screen editor edits; null shows the canvas. */
  richtext: RouteField | null
}

const KINDS: readonly WorkspaceKind[] = ['document', 'symbol', 'template']

function kindOf(value: string | null): WorkspaceKind {
  return KINDS.find((kind) => kind === value) ?? 'document'
}

function richtextOf(params: URLSearchParams): RouteField | null {
  const nodeId = params.get('target')
  const fieldPath = params.get('field')
  if (params.get('surface') !== 'richtext' || !nodeId || !fieldPath) {
    return null
  }
  return { nodeId, fieldPath }
}

export function readRouteParams(search: string): NativeRouteParams {
  const params = new URLSearchParams(search)
  return {
    treeRowId: params.get('node') || null,
    kind: kindOf(params.get('kind')),
    variantId: params.get('variant') || null,
    richtext: richtextOf(params),
  }
}
