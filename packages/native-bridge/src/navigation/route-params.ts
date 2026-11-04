import type { WorkspaceKind } from '@rblocks/core/app/document-session'

import type { Hello } from '#bridge/bridge-runtime.js'
import type { FieldKey } from '#richtext/richtext-store.js'

/** What the native page opens, read from its URL: `?node=<treeRowId>&kind=<kind>&variant=<variantId>`, for the full screen editor with `&surface=richtext&target=<nodeId>&field=<fieldPath>`, and `&group=<id>` for the pages of one native editor. */
export interface NativeRouteParams {
  /** The tree row to open; null opens none. */
  treeRowId: string | null
  /** The tree the row is in; `document` when absent or unknown. */
  kind: WorkspaceKind
  /** The variant to open; null opens the node's default. */
  variantId: string | null
  /** The field the full screen editor edits, by its index path; null shows the canvas. */
  richtext: FieldKey | null
  /** Names the pages of one native editor, which count each other as their own client in the room; null for none. */
  group: string | null
}

/** The part of the route params that `route.open` replaces; `group` stays. */
export type NativeRoute = Omit<NativeRouteParams, 'group'>

const KINDS: readonly WorkspaceKind[] = ['document', 'symbol', 'template']

const ROUTE_KEYS = ['node', 'kind', 'variant', 'surface', 'target', 'field']

function kindOf(value: string | null): WorkspaceKind {
  return KINDS.find((kind) => kind === value) ?? 'document'
}

function richtextOf(params: URLSearchParams): FieldKey | null {
  const nodeId = params.get('target')
  const fieldPath = params.get('field')
  if (params.get('surface') !== 'richtext' || !nodeId || !fieldPath) {
    return null
  }
  return { nodeId, fieldPath }
}

/** What the native page opens, read from the query string of its URL. */
export function readRouteParams(search: string): NativeRouteParams {
  const params = new URLSearchParams(search)
  return {
    treeRowId: params.get('node') || null,
    kind: kindOf(params.get('kind')),
    variantId: params.get('variant') || null,
    richtext: richtextOf(params),
    group: params.get('group') || null,
  }
}

function routeEntries({ treeRowId, kind, variantId, richtext }: NativeRoute) {
  const entries: [string, string | null][] = [
    ['node', treeRowId],
    ['kind', kind === 'document' ? null : kind],
    ['variant', variantId],
    ['surface', richtext && 'richtext'],
    ['target', richtext?.nodeId ?? null],
    ['field', richtext?.fieldPath ?? null],
  ]
  return entries.filter((entry): entry is [string, string] => entry[1] !== null)
}

/** The route `params` name, without their `group`. */
export function routeOf({
  treeRowId,
  kind,
  variantId,
  richtext,
}: NativeRouteParams): NativeRoute {
  return { treeRowId, kind, variantId, richtext }
}

/** The query string of `search` with `route` in place of the route it names; other parameters, such as `group`, stay. */
export function routeSearch(search: string, route: NativeRoute): string {
  const params = new URLSearchParams(search)
  for (const key of ROUTE_KEYS) params.delete(key)
  for (const [key, value] of routeEntries(route)) params.set(key, value)
  return `?${params.toString()}`
}

/** The surface that shows `route`: the full screen richtext editor for a field, else the canvas. */
export function routeSurface({
  richtext,
}: Pick<NativeRoute, 'richtext'>): Hello['surface'] {
  return richtext ? 'richtext' : 'canvas'
}
