import type { WorkspaceKind } from '@rblocks/core/app/document-session'

import type { Hello } from '#bridge/bridge-runtime.js'
import type { DocumentField } from '#protocol'

import { documentKindSchema } from '#protocol'

/** What the native page opens, read from its URL: `?node=<treeRowId>&kind=<kind>&variant=<variantId>`, for the full screen editor with `&surface=richtext&field=<fieldPath>`, of a node with `&target=<nodeId>` and else of the document's properties, and `&group=<id>` for the pages of one native editor. */
export interface NativeRouteParams {
  /** The tree row to open; null opens none. */
  treeRowId: string | null
  /** The tree the row is in; `document` when absent or unknown. */
  kind: WorkspaceKind
  /** The variant to open; null opens the node's default. */
  variantId: string | null
  /** The field the full screen editor edits, by its index path; null shows the canvas. */
  richtext: DocumentField | null
  /** Names the pages of one native editor, which count each other as their own client in the room; null for none. */
  group: string | null
}

/** The part of the route params that `route.open` replaces; `group` stays. */
export type NativeRoute = Omit<NativeRouteParams, 'group'>

const ROUTE_PARAMS = {
  node: (route) => route.treeRowId,
  kind: (route) => (route.kind === 'document' ? null : route.kind),
  variant: (route) => route.variantId,
  surface: (route) => route.richtext && 'richtext',
  target: ({ richtext }) =>
    richtext?.target.kind === 'node' ? richtext.target.nodeId : null,
  field: (route) => route.richtext?.fieldPath ?? null,
} satisfies Record<string, (route: NativeRoute) => string | null>

const ROUTE_PARAM_ENTRIES = Object.entries(ROUTE_PARAMS)

function kindOf(value: string | null): WorkspaceKind {
  const kind = documentKindSchema.safeParse(value)
  return kind.success ? kind.data : 'document'
}

function richtextOf(params: URLSearchParams): DocumentField | null {
  const nodeId = params.get('target')
  const fieldPath = params.get('field')
  if (params.get('surface') !== 'richtext' || !fieldPath) return null
  return {
    target: nodeId ? { kind: 'node', nodeId } : { kind: 'document' },
    fieldPath,
  }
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
  for (const [key] of ROUTE_PARAM_ENTRIES) params.delete(key)
  for (const [key, valueOf] of ROUTE_PARAM_ENTRIES) {
    const value = valueOf(route)
    if (value !== null) params.set(key, value)
  }
  return `?${params.toString()}`
}

/** The surfaces of the native page; the site's preview pages say hello as `preview`. */
export type PageSurface = Exclude<Hello['surface'], 'preview'>

/** The surface a native page shows: the site page for `?surface=site`, the value page for `?surface=richtextValue`, else the surface of the route it names. */
export function pageSurface(search: string): PageSurface {
  const surface = new URLSearchParams(search).get('surface')
  return surface === 'site' || surface === 'richtextValue'
    ? surface
    : routeSurface(readRouteParams(search))
}

/** The surface that shows `route`: the full screen richtext editor for a field, else the canvas. */
export function routeSurface({
  richtext,
}: Pick<NativeRoute, 'richtext'>): PageSurface {
  return richtext ? 'richtext' : 'canvas'
}
