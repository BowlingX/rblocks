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
    kind:
      extractErrorCode(cause) === ErrorCode.RestoreParentMissing
        ? 'parentMissing'
        : 'failed',
    error: cause,
  }
}

function withValues(data: unknown, values: ConflictValues) {
  const next = structuredClone(data ?? {}) as Record<string, unknown>
  for (const [path, value] of Object.entries(values)) setPath(next, path, value)
  return next
}

function useRestoreFlow(
  mutations: CollectionMutations,
  onRestored?: () => void,
) {
  const failed = useFailureToast(messages.restoreFailed)
  const errorMessage = useErrorMessage()
  const [conflict, setConflict] = useState<ItemRestoreConflict | null>(null)
  const [placing, setPlacing] = useState<ItemRestorePlacing | null>(null)

  const attempt = useCallback(
    async (item: StoredItem, data?: unknown, place?: RestorePlace) => {
      try {
        await mutations.restore(item, data, place)
        onRestored?.()
        return { kind: 'restored' } as const
      } catch (cause) {
        return restoreOutcome(cause, item.rowId)
      }
    },
    [mutations, onRestored],
  )

  const settle = useCallback(
    (item: StoredItem, outcome: Outcome, place?: RestorePlace) => {
      if (outcome.kind === 'conflicts') {
        setConflict({ item, conflicts: outcome.conflicts, place })
      } else if (outcome.kind === 'parentMissing') {
        setPlacing({ item, message: errorMessage(outcome.error) })
      } else if (outcome.kind === 'failed') {
        failed(outcome.error)
      }
    },
    [errorMessage, failed],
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
      const data = withValues(item.draftData, values)
      const outcome = await attempt(item, data, place)
      if (outcome.kind === 'conflicts') return outcome.conflicts
      setConflict(null)
      settle(item, outcome, place)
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
      const outcome = await attempt(placing.item, undefined, place)
      if (outcome.kind === 'failed' || outcome.kind === 'parentMissing') {
        return { status: 'failed', message: errorMessage(outcome.error) }
      }
      setPlacing(null)
      settle(placing.item, outcome, place)
      return { status: 'resolved' }
    },
    [placing, attempt, errorMessage, settle, setPlacing],
  )
  const onCancel = useCallback(() => setPlacing(null), [setPlacing])
  return { placing, onResolve, onCancel }
}

/** Restores deleted items, asking for new unique values or a location when a restore needs them. */
export function useItemRestore(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  onRestored?: () => void,
) {
  const flow = useRestoreFlow(mutations, onRestored)
  const { attempt, settle } = flow
  const restore = useCallback(
    async (item: StoredItem) => settle(item, await attempt(item)),
    [attempt, settle],
  )
  return {
    restore,
    conflictDialog: { collection, ...useConflictDialog(flow) },
    locationDialog: { collection, ...useLocationDialog(flow) },
  }
}
