'use client'

import { type ReactNode } from 'react'

import { useIntl } from 'react-intl'

import type { DocumentTreeNode } from '#cms/document-tree'
import type { TreeDataSource } from '#ui/tree'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { Text } from '#ui/text'

import type {
  RestoreConflict,
  RestoreConflictKind,
  ResolveFn,
} from './restore-conflict.types.js'

import { ConflictDialogShell } from './conflict-dialog-shell.js'
import styles from './conflict-form-shell.module.css'
import { ParentConflictForm } from './parent-conflict-form.js'
import { messages } from './restore-conflict-dialog.lang.js'
import { SlugConflictForm } from './slug-conflict-form.js'

export type {
  RestoreConflict,
  RestoreConflictKind,
} from './restore-conflict.types.js'

interface RestoreConflictDialogProps {
  conflict: RestoreConflict | null
  /** Document tree for the location picker (read from the cache by the container). */
  dataSource: TreeDataSource<DocumentTreeNode> | null
  onResolve: ResolveFn
  onCancel: () => void
}

function Notice({
  title,
  body,
  onCancel,
}: {
  title: string
  body: ReactNode
  onCancel: () => void
}) {
  const intl = useIntl()
  return (
    <div className={styles['card']}>
      <Dialog.Header title={title} />
      <Dialog.Body>{body}</Dialog.Body>
      <Dialog.Footer>
        <Button variant="ghost" onClick={onCancel}>
          {intl.formatMessage(messages.close)}
        </Button>
      </Dialog.Footer>
    </div>
  )
}

function ParentContent({
  conflict,
  dataSource,
  onResolve,
  onCancel,
}: {
  conflict: RestoreConflict
  dataSource: TreeDataSource<DocumentTreeNode> | null
  onResolve: ResolveFn
  onCancel: () => void
}) {
  const intl = useIntl()

  if (conflict.row.tree === 'symbol') {
    return (
      <Notice
        title={intl.formatMessage(messages.errorTitle)}
        body={
          <Alert variant="warning">
            {intl.formatMessage(messages.symbolUnsupported)}
          </Alert>
        }
        onCancel={onCancel}
      />
    )
  }
  if (!dataSource) {
    return (
      <Notice
        title={intl.formatMessage(messages.parentTitle)}
        body={<Text>{intl.formatMessage(messages.loadingTree)}</Text>}
        onCancel={onCancel}
      />
    )
  }
  return (
    <ParentConflictForm
      message={conflict.message}
      dataSource={dataSource}
      onResolve={onResolve}
      onCancel={onCancel}
    />
  )
}

function ConflictContent({
  conflict,
  dataSource,
  onResolve,
  onCancel,
}: {
  conflict: RestoreConflict
  dataSource: TreeDataSource<DocumentTreeNode> | null
  onResolve: ResolveFn
  onCancel: () => void
}) {
  const intl = useIntl()

  if (conflict.kind === 'slug') {
    return (
      <SlugConflictForm
        message={conflict.message}
        onResolve={onResolve}
        onCancel={onCancel}
      />
    )
  }
  if (conflict.kind === 'error') {
    return (
      <Notice
        title={intl.formatMessage(messages.errorTitle)}
        body={<Alert variant="destructive">{conflict.message}</Alert>}
        onCancel={onCancel}
      />
    )
  }
  return (
    <ParentContent
      conflict={conflict}
      dataSource={dataSource}
      onResolve={onResolve}
      onCancel={onCancel}
    />
  )
}

function titleFor(kind: RestoreConflictKind) {
  if (kind === 'slug') return messages.slugTitle
  if (kind === 'parent') return messages.parentTitle
  return messages.errorTitle
}

export function RestoreConflictDialog({
  conflict,
  dataSource,
  onResolve,
  onCancel,
}: RestoreConflictDialogProps) {
  const intl = useIntl()

  return (
    <ConflictDialogShell
      open={conflict !== null}
      ariaLabel={intl.formatMessage(titleFor(conflict?.kind ?? 'error'))}
      onCancel={onCancel}
    >
      {conflict && (
        <ConflictContent
          key={`${conflict.row.nodeId}:${conflict.kind}`}
          conflict={conflict}
          dataSource={dataSource}
          onResolve={onResolve}
          onCancel={onCancel}
        />
      )}
    </ConflictDialogShell>
  )
}
