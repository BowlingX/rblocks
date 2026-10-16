import type { ReferenceKind, UsageReferenceFragment } from '#gql/graphql.js'

import { collectionPath } from '#app/routes/cms/cms-path.js'
import { workspaceBasePath } from '#app/routes/editor/workspace-path.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'
import { withQuery } from '#utils/url'

import { UsageDocumentFragment, UsageItemFragment } from './operations.js'

export interface UsageRow {
  /** The referencing variant or collection item. */
  sourceId: string
  name: string | null
  /** A page's slug path, or the collection of an item. */
  detail: string | null
  /** The source's editor route; null for documents without one, e.g. assets. */
  path: string | null
  /** Null for collection items. */
  variantName: string | null
  /** The referencing document; null for collection items. */
  documentId: string | null
  kinds: ReferenceKind[]
  targets: string[]
  inDraft: boolean
  inPublished: boolean
}

export function documentLocation(
  ref: FragmentType<typeof UsageDocumentFragment> | null | undefined,
) {
  const location = unmask(UsageDocumentFragment, ref)?.location
  if (!location || location.tree === 'asset') return null
  return { ...location, tree: location.tree }
}

function itemSource(
  ref: FragmentType<typeof UsageItemFragment> | null | undefined,
) {
  const item = unmask(UsageItemFragment, ref)
  if (!item?.collection) return null
  return {
    id: item.rowId,
    name: item.draftTitle || null,
    collection: item.collection.name,
  }
}

type DocumentTarget = Extract<
  UsageReferenceFragment,
  { document?: unknown }
>['document']

function documentName(document: DocumentTarget) {
  return documentLocation(document)?.name ?? document?.deletedName ?? null
}

function targetName(ref: UsageReferenceFragment) {
  if ('asset' in ref) return ref.asset?.originalFilename ?? null
  if ('document' in ref) return documentName(ref.document)
  return 'item' in ref ? (itemSource(ref.item)?.name ?? null) : null
}

function variantSource(
  variant: NonNullable<UsageReferenceFragment['variant']>,
) {
  const location = documentLocation(variant.document)
  return {
    sourceId: variant.rowId,
    name: location?.name ?? null,
    detail: location?.slugPath ?? null,
    path:
      location &&
      withQuery(workspaceBasePath(location.tree, location.nodeRowId), {
        v: variant.rowId,
      }),
    variantName: variant.displayName,
    documentId: location?.documentId ?? null,
  }
}

function itemSourceRow(ref: UsageReferenceFragment['sourceItem']) {
  const item = itemSource(ref)
  if (!item) return null
  return {
    sourceId: item.id,
    name: item.name,
    detail: item.collection,
    path: collectionPath(item.collection, item.id),
    variantName: null,
    documentId: null,
  }
}

const sourceRow = (ref: UsageReferenceFragment) =>
  ref.variant ? variantSource(ref.variant) : itemSourceRow(ref.sourceItem)

function addUnique<T>(values: T[], value: T | null) {
  if (value !== null && !values.includes(value)) values.push(value)
}

/** One row per referencing variant or item; the server returns a source's references adjacent. */
export function groupUsages(refs: readonly UsageReferenceFragment[]) {
  const rows: UsageRow[] = []
  for (const ref of refs) {
    const source = sourceRow(ref)
    if (!source) continue
    let row = rows.at(-1)
    if (row?.sourceId !== source.sourceId) {
      row = {
        ...source,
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
