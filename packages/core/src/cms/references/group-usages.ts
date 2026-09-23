import type { WorkspaceTarget } from '#app/routes/editor/workspace-path.js'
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

interface UsageLocation extends WorkspaceTarget {
  documentId: string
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

function usageLocation(
  ref: FragmentType<typeof UsageDocumentFragment> | null | undefined,
) {
  const location = unmask(UsageDocumentFragment, ref)?.location
  if (!location || location.tree === 'asset') return null
  return {
    documentId: location.documentId,
    kind: location.tree,
    treeRowId: location.nodeRowId,
    name: location.name,
    slugPath: location.slugPath ?? null,
  }
}

function targetName(ref: UsageReferenceFragment) {
  if ('asset' in ref) return ref.asset?.originalFilename ?? null
  if ('document' in ref) return usageLocation(ref.document)?.name ?? null
  return null
}

function addUnique<T>(values: T[], value: T | null) {
  if (value !== null && !values.includes(value)) values.push(value)
}

/** One row per referencing variant; the server returns a variant's references adjacent. */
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
