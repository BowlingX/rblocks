'use client'

import { useCallback, useState } from 'react'

import type { RestorePlace } from '#content/collections/client.js'
import type { ResolveFn } from '#editor/restore'
import type { CollectionSchema } from '#schema/collection.js'

import { ErrorCode } from '#errors'
import { extractErrorCode } from '#errors/extract-error-code.js'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { setPath } from '#utils/set-path'

import type {
  ConflictValues,
  ItemRestoreConflict,
} from './item-restore-conflict-dialog.js'
import type { ItemRestorePlacing } from './item-restore-location-dialog.js'
import type { CollectionMutations } from './use-collection-mutations.js'
import type { StoredItem } from './use-item-save.js'

import { messages } from './collections-view.lang.js'
import { type ValueConflict, valueConflicts } from './value-conflicts.js'

type Outcome =
  | { kind: 'restored' }
  | { kind: 'conflicts'; conflicts: readonly ValueConflict[] }
  | { kind: 'parentMissing' | 'failed'; error: unknown }

/** Writes an item back, with new values for taken unique fields or a new location when asked for them. */
export type RestoreWrite = (
  item: StoredItem,
  data?: unknown,
  place?: RestorePlace,
) => Promise<unknown>

const PARENT_GONE = new Set<string | null>([
  ErrorCode.RestoreParentMissing,
  ErrorCode.CollectionParentInvalid,
])

/** What a failed restore needs: new unique values, a location, or nothing that would help; with `rowId`, only that item's conflicts ask for new values. */
export function restoreOutcome(cause: unknown, rowId?: string): Outcome {
  const conflicts = valueConflicts(cause)
  if (
    conflicts?.every(
      (conflict) => rowId === undefined || conflict.itemId === rowId,
    )
  ) {
    return { kind: 'conflicts', conflicts }
  }
  return {
    kind: PARENT_GONE.has(extractErrorCode(cause)) ? 'parentMissing' : 'failed',
    error: cause,
  }
}

function withValues(data: unknown, values: ConflictValues) {
  const next = structuredClone(data ?? {}) as Record<string, unknown>
  for (const [path, value] of Object.entries(values)) setPath(next, path, value)
  return next
}

function useRestoreFlow(write: RestoreWrite, onRestored?: () => void) {
  const failed = useFailureToast(messages.restoreFailed)
  const errorMessage = useErrorMessage()
  const [conflict, setConflict] = useState<ItemRestoreConflict | null>(null)
  const [placing, setPlacing] = useState<ItemRestorePlacing | null>(null)

  const attempt = useCallback(
    async (item: StoredItem, data?: unknown, place?: RestorePlace) => {
      try {
        await write(item, data, place)
        return { kind: 'restored' } as const
      } catch (cause) {
        return restoreOutcome(cause, item.rowId)
      }
    },
    [write],
  )

  const settle = useCallback(
    (
      item: StoredItem,
      outcome: Outcome,
      place?: RestorePlace,
      data?: unknown,
    ) => {
      if (outcome.kind === 'restored') {
        onRestored?.()
      } else if (outcome.kind === 'conflicts') {
        setConflict({ item, conflicts: outcome.conflicts, place, data })
      } else if (outcome.kind === 'parentMissing') {
        setPlacing({ item, message: errorMessage(outcome.error), data })
      } else if (outcome.kind === 'failed') {
        failed(outcome.error)
      }
    },
    [errorMessage, failed, onRestored],
  )
  return {
    conflict,
    setConflict,
    placing,
    setPlacing,
    attempt,
    settle,
    errorMessage,
  }
}

function useConflictDialog(flow: ReturnType<typeof useRestoreFlow>) {
  const { conflict, setConflict, attempt, settle } = flow
  const onResolve = useCallback(
    async (values: ConflictValues) => {
      if (!conflict) return null
      const { item, place } = conflict
      const data = withValues(conflict.data ?? item.draftData, values)
      const outcome = await attempt(item, data, place)
      if (outcome.kind === 'conflicts') return outcome.conflicts
      setConflict(null)
      settle(item, outcome, place, data)
      return null
    },
    [conflict, attempt, settle, setConflict],
  )
  const onCancel = useCallback(() => setConflict(null), [setConflict])
  return { conflict, onResolve, onCancel }
}

function useLocationDialog(flow: ReturnType<typeof useRestoreFlow>) {
  const { placing, setPlacing, attempt, settle, errorMessage } = flow
  const onResolve = useCallback<ResolveFn>(
    async ({ targetParentId, restoreToRoot }) => {
      if (!placing) return { status: 'resolved' }
      const place: RestorePlace =
        restoreToRoot || !targetParentId
          ? { toRoot: true }
          : { parentId: targetParentId }
      const outcome = await attempt(placing.item, placing.data, place)
      if (outcome.kind === 'failed' || outcome.kind === 'parentMissing') {
        return { status: 'failed', message: errorMessage(outcome.error) }
      }
      setPlacing(null)
      settle(placing.item, outcome, place, placing.data)
      return { status: 'resolved' }
    },
    [placing, attempt, errorMessage, settle, setPlacing],
  )
  const onCancel = useCallback(() => setPlacing(null), [setPlacing])
  return { placing, onResolve, onCancel }
}

/** Writes items back through `write`; `tryRestore` resolves with what follows: the dialog asking for new unique values or a location, or `onRestored`. A failure toasts at once and resolves with nothing. */
export function useItemRestoreFlow(
  collection: CollectionSchema,
  write: RestoreWrite,
  onRestored?: () => void,
) {
  const flow = useRestoreFlow(write, onRestored)
  const { attempt, settle } = flow
  const tryRestore = useCallback(
    async (item: StoredItem) => {
      const outcome = await attempt(item)
      if (outcome.kind === 'failed') {
        settle(item, outcome)
        return
      }
      return () => settle(item, outcome)
    },
    [attempt, settle],
  )
  return {
    tryRestore,
    conflictDialog: { collection, ...useConflictDialog(flow) },
    locationDialog: { collection, ...useLocationDialog(flow) },
  }
}

/** Restores deleted items, asking for new unique values or a location when a restore needs them. */
export function useItemRestore(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  onRestored?: () => void,
) {
  const { tryRestore, ...dialogs } = useItemRestoreFlow(
    collection,
    mutations.restore,
    onRestored,
  )
  const restore = useCallback(
    async (item: StoredItem) => (await tryRestore(item))?.(),
    [tryRestore],
  )
  return { restore, ...dialogs }
}
