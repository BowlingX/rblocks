'use client'

import { useCallback, useRef, useState } from 'react'

import { useDocumentTreeData } from '#cms/document-tree'
import {
  type OrphanedDocumentRow,
  useOrphanedDocuments,
  useRestoreActions,
} from '#cms/restore'
import { hasGraphQLErrorCode } from '#cms/tree-core'
import { ErrorCode } from '#errors'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useFailureToast } from '#errors/use-failure-toast.js'

import type {
  RestoreConflict,
  RestoreConflictKind,
  RestoreOutcome,
  ResolveOptions,
} from './restore-conflict.types.js'

import { RestoreConflictDialog } from './restore-conflict-dialog.js'
import { messages } from './restore-conflict-dialog.lang.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'

interface RestoreDeletedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function classifyConflict(error: unknown): RestoreConflictKind | 'error' {
  if (hasGraphQLErrorCode(error, ErrorCode.RestoreParentMissing))
    return 'parent'
  if (hasGraphQLErrorCode(error, ErrorCode.SlugConflict)) return 'slug'
  return 'error'
}

interface RestoreFailure {
  kind: RestoreConflictKind | 'error'
  error: unknown
}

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
  }
}

export function RestoreDeletedDialog({
  open,
  onOpenChange,
}: RestoreDeletedDialogProps) {
  const { rows, loading, loadingMore, hasNextPage, loadMore } =
    useOrphanedDocuments(!open)
  const { dataSource } = useDocumentTreeData(undefined, 'cache-first', !open)
  const { restoreDeletedNode } = useRestoreActions()
  const resolveError = useErrorMessage()
  const failRestore = useFailureToast(messages.errorTitle)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [conflict, setConflict] = useState<RestoreConflict | null>(null)
  const resolutionRef = useRef<ResolveOptions>({})

  const runRestore = useCallback(
    async (
      row: OrphanedDocumentRow,
      options: ResolveOptions,
    ): Promise<RestoreFailure | null> => {
      const { tree, nodeId } = row
      if (!tree || !nodeId) return null
      setRestoringId(nodeId)
      try {
        await restoreDeletedNode(toMutationVars(tree, nodeId, options))
        setConflict(null)
        return null
      } catch (error) {
        return { kind: classifyConflict(error), error }
      } finally {
        setRestoringId(null)
      }
    },
    [restoreDeletedNode],
  )

  const onRestore = useCallback(
    (row: OrphanedDocumentRow) => {
      resolutionRef.current = {}
      void (async () => {
        const failure = await runRestore(row, resolutionRef.current)
        if (!failure) return
        if (failure.kind === 'error') {
          failRestore(failure.error)
        } else {
          setConflict({
            row,
            kind: failure.kind,
            message: resolveError(failure.error),
          })
        }
      })()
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

  return (
    <RestoreDeletedDialogView
      open={open}
      onOpenChange={onOpenChange}
      rows={rows}
      loading={loading}
      loadingMore={loadingMore}
      hasNextPage={hasNextPage}
      onLoadMore={loadMore}
      restoringId={restoringId}
      onRestore={onRestore}
    >
      <RestoreConflictDialog
        conflict={conflict}
        dataSource={dataSource}
        onResolve={onResolve}
        onCancel={onCancel}
      />
    </RestoreDeletedDialogView>
  )
}
