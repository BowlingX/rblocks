import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type {
  DocumentStatus,
  ReferenceKind,
  UsageReferenceFragment,
} from '#gql/graphql.js'

import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

import { UsageDocumentFragment } from './operations.js'

export interface UsageLocation {
  documentId: string
  kind: WorkspaceKind
  treeRowId: string
  name: string
  slugPath: string | null
}

export interface UsageRow {
  variantId: string
  variantName: string
  status: DocumentStatus
  location: UsageLocation | null
  kinds: ReferenceKind[]
  targets: string[]
  inDraft: boolean
  inPublished: boolean
}

interface TreeNode {
  rowId: string
  name: string
  slugPath?: string | null
}

function locationIn(
  documentId: string,
  kind: WorkspaceKind,
  node: TreeNode | null | undefined,
): UsageLocation | null {
  if (!node) return null
  return {
    documentId,
    kind,
    treeRowId: node.rowId,
    name: node.name,
    slugPath: node.slugPath ?? null,
  }
}

function usageLocation(
  ref: FragmentType<typeof UsageDocumentFragment> | null | undefined,
) {
  const document = unmask(UsageDocumentFragment, ref)
  if (!document) return null
  return (
    locationIn(document.rowId, 'document', document.documentTrees.nodes[0]) ??
    locationIn(document.rowId, 'symbol', document.symbolTrees.nodes[0]) ??
    locationIn(document.rowId, 'template', document.templateTrees.nodes[0])
  )
}

function targetName(ref: UsageReferenceFragment) {
  if ('asset' in ref) return ref.asset?.originalFilename ?? null
  if ('document' in ref) return usageLocation(ref.document)?.name ?? null
  return null
}

function addUnique<T>(values: T[], value: T | null) {
  if (value !== null && !values.includes(value)) values.push(value)
}

/** One row per referencing variant; the server orders references by variant, so a variant's references are adjacent. */
export function groupUsages(refs: readonly UsageReferenceFragment[]) {
  const rows: UsageRow[] = []
  for (const ref of refs) {
    const variant = ref.variant
    if (!variant) continue
    let row = rows.at(-1)
    if (row?.variantId !== variant.rowId) {
      row = {
        variantId: variant.rowId,
        variantName: variant.displayName,
        status: variant.status,
        location: usageLocation(variant.document),
        kinds: [],
        targets: [],
        inDraft: false,
        inPublished: false,
      }
      rows.push(row)
    }
    addUnique(row.kinds, ref.kind)
    addUnique(row.targets, targetName(ref))
    row.inDraft ||= ref.inDraft
    row.inPublished ||= ref.inPublished
  }
  return rows
}
