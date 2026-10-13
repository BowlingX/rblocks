'use client'

import { useCallback, useRef, useState } from 'react'

import { useIntl } from 'react-intl'

import type { TreeKind } from '#gql/graphql.js'

import {
  type OrphanedDocumentRow,
  useOrphanedDocuments,
  useRestoreActions,
} from '#cms/restore'
import { hasGraphQLErrorCode } from '#cms/tree-core'
import { useTreeLocationSource } from '#editor/tree-location'
import { ErrorCode } from '#errors'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useFailureToast } from '#errors/use-failure-toast.js'
import { Dialog, useConfirmAction } from '#ui/dialog'

import type {
  RestoreConflict,
  RestoreConflictKind,
  RestoreOutcome,
  ResolveOptions,
} from './restore-conflict.types.js'

import { RestoreConflictDialog } from './restore-conflict-dialog.js'
import { messages as conflictMessages } from './restore-conflict-dialog.lang.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'
import { messages } from './restore-deleted-dialog.lang.js'
import { orphanLabel } from './restore-deleted-format.js'
import { restoreConfirmCopy } from './restore-row-action.js'

interface RestoreDeletedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Trees whose deleted items the dialog lists. */
  trees: TreeKind[]
}

function classifyConflict(error: unknown): RestoreConflictKind | 'error' {
  if (
    hasGraphQLErrorCode(error, ErrorCode.RestoreParentMissing) ||
    hasGraphQLErrorCode(error, ErrorCode.HomepageNesting)
  )
    return 'parent'
  if (hasGraphQLErrorCode(error, ErrorCode.SlugConflict)) return 'slug'
  if (hasGraphQLErrorCode(error, ErrorCode.FolderNameConflict)) return 'name'
  return 'error'
}

interface RestoreFailure {
  kind: RestoreConflictKind | 'error'
  error: unknown
}

const CONFIRM_COPY = restoreConfirmCopy(
  messages.confirmRestoreTitle,
  messages.confirmRestoreDescription,
)

function toMutationVars(
  tree: NonNullable<OrphanedDocumentRow['tree']>,
  nodeId: string,
  options: ResolveOptions,
) {
  return {
    tree,
    nodeId,
    targetParentId: options.restoreToRoot
      ? null
      : (options.targetParentId ?? null),
    newSlug: options.newSlug ?? null,
    restoreToRoot: options.restoreToRoot,
    newName: options.newName ?? null,
  }
}

/** A parent conflict needs a new location in the tree the deleted row came from. */
function useConflictLocation(conflict: RestoreConflict | null) {
  const row = conflict?.kind === 'parent' ? conflict.row : null
  return useTreeLocationSource(
    row?.tree ?? null,
    row?.nodeType ?? row?.tree ?? 'document',
  )
}

function useRunRestore(
  setConflict: (conflict: RestoreConflict | null) => void,
) {
  const { restoreDeletedNode } = useRestoreActions()
  return useCallback(
    async (
      row: OrphanedDocumentRow,
      options: ResolveOptions,
    ): Promise<RestoreFailure | null> => {
      const { tree, nodeId } = row
      if (!tree || !nodeId) return null
      try {
        await restoreDeletedNode(toMutationVars(tree, nodeId, options))
        setConflict(null)
        return null
      } catch (error) {
        return { kind: classifyConflict(error), error }
      }
    },
    [restoreDeletedNode, setConflict],
  )
}

function useRestoreConflict() {
  const resolveError = useErrorMessage()
  const failRestore = useFailureToast(conflictMessages.errorTitle)
  const [conflict, setConflict] = useState<RestoreConflict | null>(null)
  const { location, locationError } = useConflictLocation(conflict)
  const resolutionRef = useRef<ResolveOptions>({})
  const runRestore = useRunRestore(setConflict)

  const restoreConfirmed = useCallback(
    async (row: OrphanedDocumentRow) => {
      resolutionRef.current = {}
      const failure = await runRestore(row, resolutionRef.current)
      if (!failure) return
      if (failure.kind === 'error') {
        failRestore(failure.error)
        return
      }
      const kind = failure.kind
      const message = resolveError(failure.error)
      return () => setConflict({ row, kind, message })
    },
    [runRestore, failRestore, resolveError],
  )

  const onResolve = useCallback(
    async (partial: ResolveOptions): Promise<RestoreOutcome> => {
      if (!conflict) return { status: 'resolved' }
      resolutionRef.current = { ...resolutionRef.current, ...partial }
      const failure = await runRestore(conflict.row, resolutionRef.current)
      if (!failure) return { status: 'resolved' }
      const message = resolveError(failure.error)
      if (failure.kind !== 'error' && failure.kind !== conflict.kind) {
        setConflict({ row: conflict.row, kind: failure.kind, message })
      }
      return { status: 'failed', message }
    },
    [conflict, runRestore, resolveError],
  )

  const onCancel = useCallback(() => {
    resolutionRef.current = {}
    setConflict(null)
  }, [])

  const conflictDialog = {
    conflict,
    location,
    locationError,
    onResolve,
    onCancel,
  }
  return { restoreConfirmed, conflictDialog }
}

export function RestoreDeletedDialog({
  open,
  onOpenChange,
  trees,
}: RestoreDeletedDialogProps) {
  const { loadMore, ...orphans } = useOrphanedDocuments(trees, !open)
  const intl = useIntl()
  const { restoreConfirmed, conflictDialog } = useRestoreConflict()
  const confirm = useConfirmAction(CONFIRM_COPY, restoreConfirmed, (row) => ({
    name: orphanLabel(row, intl.formatMessage(messages.untitled)),
  }))

  return (
    <RestoreDeletedDialogView
      open={open}
      onOpenChange={onOpenChange}
      {...orphans}
      onLoadMore={loadMore}
      onRestore={confirm.request}
    >
      <Dialog.Confirm {...confirm.dialog} />
      <RestoreConflictDialog {...conflictDialog} />
    </RestoreDeletedDialogView>
  )
}
