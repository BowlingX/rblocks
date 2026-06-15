import { generateKeyBetween } from 'fractional-indexing'

import type {
  CreateDocumentVariantMutationVariables,
  DocumentVariantFragment as DocumentVariantData,
  UpdateDocumentVariantSettingsMutationVariables,
} from '#gql/graphql.js'

import type { VariantFormItem } from './variant-schema.js'

export type VariantUpdate = Pick<DocumentVariantData, 'rowId'> &
  Pick<
    UpdateDocumentVariantSettingsMutationVariables,
    | 'displayName'
    | 'startAt'
    | 'endAt'
    | 'clearStart'
    | 'clearEnd'
    | 'orderIndex'
  >

/**
 * `VariantCreate` mirrors `CreateDocumentVariantMutationVariables` minus
 * `documentId` (provided by the hook). `variantId` is the client-allocated
 * UUID that round-trips through the form so optimistic UI works.
 */
export type VariantCreate = Omit<
  CreateDocumentVariantMutationVariables,
  'documentId'
>

export interface PendingChanges {
  toUpdate: VariantUpdate[]
  toCreate: VariantCreate[]
  toDelete: string[]
}

// NOTE: In case we will have other cases like this in the future, we should take this
// As a base and then generalize it independent of the data structure, as the concept will be the same

/**
 * Walks form items left-to-right, keeping each existing key when it's
 * still strictly between the previous chosen key and the next preserved
 * key. Otherwise generates a key with `generateKeyBetween(prev, next)` so
 * the slot fits. Net effect: a no-op save emits no updates, and a single
 * move emits exactly one.
 */
function assignOrderKeys(
  formItems: VariantFormItem[],
  originalById: Map<string, DocumentVariantData>,
): string[] {
  const existingKeys: (string | null)[] = formItems.map((item) =>
    item.rowId ? (originalById.get(item.rowId)?.orderIndex ?? null) : null,
  )

  const keys: string[] = Array.from({ length: formItems.length })
  let prevKey: string | null = null

  for (let i = 0; i < formItems.length; i++) {
    let nextBound: string | null = null
    for (let j = i + 1; j < formItems.length; j++) {
      const k = existingKeys[j] ?? null
      if (k !== null && (prevKey === null || k > prevKey)) {
        nextBound = k
        break
      }
    }

    const curr: string | null = existingKeys[i] ?? null
    const canKeep: boolean =
      curr !== null &&
      (prevKey === null || curr > prevKey) &&
      (nextBound === null || curr < nextBound)

    const next: string =
      canKeep && curr !== null ? curr : generateKeyBetween(prevKey, nextBound)
    keys[i] = next
    prevKey = next
  }

  return keys
}

type VariantComparable = Pick<
  DocumentVariantData,
  'displayName' | 'startAt' | 'endAt'
>

const COMPARED_FIELDS = ['displayName', 'startAt', 'endAt'] as const

function pickComparable(v: VariantFormItem | DocumentVariantData) {
  return COMPARED_FIELDS.map((f) => (v as VariantComparable)[f] ?? null)
}

function isUnchanged(
  existing: DocumentVariantData,
  item: VariantFormItem,
  orderIndex: string,
): boolean {
  const a = pickComparable(item)
  const b = pickComparable(existing)
  return (
    a.every((value, i) => value === b[i]) && orderIndex === existing.orderIndex
  )
}

function toUpdate(
  existing: DocumentVariantData,
  item: VariantFormItem,
  orderIndex: string,
): VariantUpdate {
  return {
    rowId: existing.rowId,
    displayName: item.displayName,
    startAt: item.startAt ?? null,
    endAt: item.endAt ?? null,
    clearStart: !item.startAt,
    clearEnd: !item.endAt,
    orderIndex,
  }
}

function toCreate(item: VariantFormItem, orderIndex: string): VariantCreate {
  return {
    variantId: item.rowId ?? null,
    displayName: item.displayName,
    startAt: item.startAt ?? null,
    endAt: item.endAt ?? null,
    orderIndex,
  }
}

function appendChange(
  result: PendingChanges,
  item: VariantFormItem,
  orderIndex: string,
  originalById: Map<string, DocumentVariantData>,
): string | null {
  const existingId = item.rowId
  const existing = existingId ? originalById.get(existingId) : undefined
  if (!existing) {
    result.toCreate.push(toCreate(item, orderIndex))
    return null
  }
  if (!isUnchanged(existing, item, orderIndex)) {
    result.toUpdate.push(toUpdate(existing, item, orderIndex))
  }
  return existing.rowId
}

export function diffVariants(
  original: DocumentVariantData[],
  formItems: VariantFormItem[],
): PendingChanges {
  const result: PendingChanges = { toUpdate: [], toCreate: [], toDelete: [] }
  const originalById = new Map(original.map((v) => [v.rowId, v]))
  const seenIds = new Set<string>()
  const orderKeys = assignOrderKeys(formItems, originalById)

  for (const [index, item] of formItems.entries()) {
    const seen = appendChange(result, item, orderKeys[index]!, originalById)
    if (seen) seenIds.add(seen)
  }

  // Anything in `original` that didn't survive into the form is a delete.
  for (const v of original) {
    if (seenIds.has(v.rowId)) continue
    result.toDelete.push(v.rowId)
  }

  return result
}
