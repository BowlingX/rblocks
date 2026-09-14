'use client'

import { type ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { useErrorMessage } from '#errors/use-error-message.js'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { Text } from '#ui/text'

import type { RestoreConflict, ResolveFn } from './restore-conflict.types.js'
import type { RestoreLocationSource } from './restore-location-context.js'

import { ConflictDialogShell } from './conflict-dialog-shell.js'
import styles from './conflict-form-shell.module.css'
import { NameConflictForm } from './name-conflict-form.js'
import { ParentConflictForm } from './parent-conflict-form.js'
import { messages } from './restore-conflict-dialog.lang.js'
import { SlugConflictForm } from './slug-conflict-form.js'

export type {
  RestoreConflict,
  RestoreConflictKind,
} from './restore-conflict.types.js'

interface RestoreConflictDialogProps {
  conflict: RestoreConflict | null
  /** Tree of the conflicting row for the location picker; null while it loads. */
  location: RestoreLocationSource | null
  /** Why the tree could not be loaded, if it failed. */
  locationError?: unknown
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
  location,
  locationError,
  onResolve,
  onCancel,
}: {
  conflict: RestoreConflict
  location: RestoreLocationSource | null
  locationError: unknown
  onResolve: ResolveFn
  onCancel: () => void
}) {
  const intl = useIntl()
  const resolveError = useErrorMessage()

  if (locationError) {
    return (
      <Notice
        title={intl.formatMessage(messages.errorTitle)}
        body={
          <Alert variant="destructive">{resolveError(locationError)}</Alert>
        }
        onCancel={onCancel}
      />
    )
  }
  if (!location) {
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
      location={location}
      onResolve={onResolve}
      onCancel={onCancel}
    />
  )
}

function ConflictContent({
  conflict,
  location,
  locationError,
  onResolve,
  onCancel,
}: {
  conflict: RestoreConflict
  location: RestoreLocationSource | null
  locationError: unknown
  onResolve: ResolveFn
  onCancel: () => void
}) {
  if (conflict.kind === 'slug') {
    return (
      <SlugConflictForm
        message={conflict.message}
        onResolve={onResolve}
        onCancel={onCancel}
      />
    )
  }
  if (conflict.kind === 'name') {
    return (
      <NameConflictForm
        message={conflict.message}
        onResolve={onResolve}
        onCancel={onCancel}
      />
    )
  }
  return (
    <ParentContent
      conflict={conflict}
      location={location}
      locationError={locationError}
      onResolve={onResolve}
      onCancel={onCancel}
    />
  )
}

const TITLE_BY_KIND = {
  parent: messages.parentTitle,
  slug: messages.slugTitle,
  name: messages.nameTitle,
}

export function RestoreConflictDialog({
  conflict,
  location,
  locationError,
  onResolve,
  onCancel,
}: RestoreConflictDialogProps) {
  const intl = useIntl()

  return (
    <ConflictDialogShell
      open={conflict !== null}
      ariaLabel={intl.formatMessage(TITLE_BY_KIND[conflict?.kind ?? 'parent'])}
      onCancel={onCancel}
    >
      {conflict && (
        <ConflictContent
          key={`${conflict.row.nodeId}:${conflict.kind}`}
          conflict={conflict}
          location={location}
          locationError={locationError}
          onResolve={onResolve}
          onCancel={onCancel}
        />
      )}
    </ConflictDialogShell>
  )
}
