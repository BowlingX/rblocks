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

import type {
  RestoreConflict,
  RestoreConflictKind,
  RestoreOutcome,
  ResolveOptions,
} from './restore-conflict.types.js'

import { RestoreConflictDialog } from './restore-conflict-dialog.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'

interface RestoreDeletedDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function classifyConflict(error: unknown): RestoreConflictKind {
  if (hasGraphQLErrorCode(error, ErrorCode.RestoreParentMissing))
    return 'parent'
  if (hasGraphQLErrorCode(error, ErrorCode.SlugConflict)) return 'slug'
  return 'error'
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
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [conflict, setConflict] = useState<RestoreConflict | null>(null)
  const resolutionRef = useRef<ResolveOptions>({})

  const resolveCore = useCallback(
    async (
      row: OrphanedDocumentRow,
      options: ResolveOptions,
    ): Promise<RestoreOutcome> => {
      const { tree, nodeId } = row
      if (!tree || !nodeId) return { status: 'resolved' }
      setRestoringId(nodeId)
      try {
        await restoreDeletedNode(toMutationVars(tree, nodeId, options))
        setConflict(null)
        return { status: 'resolved' }
      } catch (error) {
        const kind = classifyConflict(error)
        const message = resolveError(error)
        setConflict({ row, kind, message })
        return { status: 'conflict', kind, message }
      } finally {
        setRestoringId(null)
      }
    },
    [restoreDeletedNode, resolveError],
  )

  const onRestore = useCallback(
    (row: OrphanedDocumentRow) => {
      resolutionRef.current = {}
      void resolveCore(row, resolutionRef.current)
    },
    [resolveCore],
  )

  const onResolve = useCallback(
    (partial: ResolveOptions): Promise<RestoreOutcome> => {
      if (!conflict) return Promise.resolve({ status: 'resolved' })
      resolutionRef.current = { ...resolutionRef.current, ...partial }
      return resolveCore(conflict.row, resolutionRef.current)
    },
    [conflict, resolveCore],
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
