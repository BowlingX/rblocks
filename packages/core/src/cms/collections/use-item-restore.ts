'use client'

import { useCallback, useState } from 'react'

import { set } from 'es-toolkit/compat'

import type { CollectionSchema } from '#schema/collection.js'

import { useFailureToast } from '#errors/use-failure-toast.js'

import type {
  ConflictValues,
  ItemRestoreConflict,
} from './item-restore-conflict-dialog.js'
import type { CollectionMutations } from './use-collection-mutations.js'
import type { StoredItem } from './use-item-save.js'

import { messages } from './collections-view.lang.js'
import { valueConflicts } from './value-conflicts.js'

function withValues(data: unknown, values: ConflictValues) {
  const next = structuredClone(data ?? {}) as Record<string, unknown>
  for (const [path, value] of Object.entries(values)) set(next, path, value)
  return next
}

/** Restores deleted items; when another item took one of their unique values, the dialog asks for new ones. */
export function useItemRestore(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  onRestored?: () => void,
) {
  const failed = useFailureToast(messages.restoreFailed)
  const [conflict, setConflict] = useState<ItemRestoreConflict | null>(null)

  const attempt = useCallback(
    async (item: StoredItem, data?: unknown) => {
      try {
        await mutations.restore(item, data)
        onRestored?.()
        return null
      } catch (cause) {
        const conflicts = valueConflicts(cause)
        if (!conflicts) failed(cause)
        return conflicts
      }
    },
    [mutations, onRestored, failed],
  )

  const restore = useCallback(
    async (item: StoredItem) => {
      const conflicts = await attempt(item)
      if (conflicts) setConflict({ item, conflicts })
    },
    [attempt],
  )

  const onResolve = useCallback(
    async (values: ConflictValues) => {
      if (!conflict) return null
      const remaining = await attempt(
        conflict.item,
        withValues(conflict.item.draftData, values),
      )
      if (!remaining) setConflict(null)
      return remaining
    },
    [conflict, attempt],
  )
  const onCancel = useCallback(() => setConflict(null), [])

  return {
    restore,
    conflictDialog: { collection, conflict, onResolve, onCancel },
  }
}
