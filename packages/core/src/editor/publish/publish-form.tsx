'use client'

import { type ReactNode, useCallback, useRef } from 'react'

import { Form, type FormActions } from '@base-ui/react/form'
import { Send, X } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import type {
  FailedPublish,
  OpsPagination,
  OpsSelection,
  PublishOp,
  PublishSummary,
} from '#cms/publish'
import type { RowSelectionState } from '#ui/data-grid'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'

import type { TreeDeleteOp } from './publish-op-format.js'

import { PublishFailedBanner } from './publish-failed-banner.js'
import { messages } from './publish-form.lang.js'
import styles from './publish-form.module.css'
import { PublishOpsGrid } from './publish-ops-grid.js'
import { useOpsSelection } from './use-ops-selection.js'

interface PublishFormValues {
  comment: string
}

interface PublishFormProps {
  draft: PublishSummary | null
  /** Loads further pages of pending ops as the list scrolls. */
  pagination?: OpsPagination
  loading: boolean
  submitting: boolean
  error: string | null
  latestFailed: FailedPublish | null
  onSubmitNow: (
    comment: string | null,
    selection: OpsSelection,
  ) => Promise<boolean>
  onClose: () => void
  /** When provided, `delete` rows gain a "Restore" row action. */
  onRestoreDelete?: (op: TreeDeleteOp) => void
  /** Error surfaced when a restore fails. */
  restoreError?: string | null
  /** Show the ops list without selection, comment or submit (viewer lacks the publish permission). */
  readOnly?: boolean
  /** Warnings about the selected ops, shown above the submit button. */
  renderWarnings?: (publishId: string, selection: OpsSelection) => ReactNode
}

function nullIfEmpty(s: string): string | null {
  const trimmed = s.trim()
  return trimmed === '' ? null : trimmed
}

export function PublishForm(props: PublishFormProps) {
  const intl = useIntl()
  const {
    draft,
    pagination,
    loading,
    submitting,
    error,
    latestFailed,
    onSubmitNow,
    onClose,
    onRestoreDelete,
    restoreError,
    readOnly = false,
    renderWarnings,
  } = props

  const actionsRef = useRef<FormActions>(null)
  const { ops, selection, selectedCount, submission, onSelectionChange } =
    useOpsSelection(draft, readOnly)

  const showOps = ops.length > 0 || latestFailed === null
  const canSubmit = !submitting && selectedCount > 0

  const onFormSubmit = useCallback(
    async (values: PublishFormValues) => {
      const submitted = await onSubmitNow(
        nullIfEmpty(values.comment),
        submission,
      )
      if (submitted) onClose()
    },
    [onSubmitNow, onClose, submission],
  )

  return (
    <Form<PublishFormValues>
      className={styles['form']}
      actionsRef={actionsRef}
      onFormSubmit={onFormSubmit}
      aria-label={intl.formatMessage(messages.publishChanges)}
    >
      <Panel.Root className={styles['root']}>
        <Panel.Header
          className={styles['header']}
          title={intl.formatMessage(messages.publishChanges)}
          suffix={<CloseButton onClose={onClose} />}
        />
        <Panel.Body className={styles['body']}>
          {latestFailed ? (
            <PublishFailedBanner errorReason={latestFailed.errorReason} />
          ) : null}
          {showOps ? (
            <OpsSection
              ops={ops}
              pagination={pagination}
              loading={loading}
              submitting={submitting}
              readOnly={readOnly}
              selection={selection}
              onSelectionChange={onSelectionChange}
              onRestoreDelete={onRestoreDelete}
            />
          ) : null}
          {draft && selectedCount > 0 && !readOnly
            ? renderWarnings?.(draft.rowId, submission)
            : null}
          <FormAlerts error={error} restoreError={restoreError} />
        </Panel.Body>
        {showOps && !readOnly ? <SubmitFooter disabled={!canSubmit} /> : null}
      </Panel.Root>
    </Form>
  )
}

interface OpsSectionProps {
  ops: PublishOp[]
  pagination?: OpsPagination
  loading: boolean
  submitting: boolean
  readOnly: boolean
  selection?: RowSelectionState
  onSelectionChange?: (selection: RowSelectionState) => void
  onRestoreDelete?: (op: TreeDeleteOp) => void
}

function OpsSection({
  ops,
  pagination,
  loading,
  submitting,
  readOnly,
  selection,
  onSelectionChange,
  onRestoreDelete,
}: OpsSectionProps) {
  const intl = useIntl()
  return (
    <>
      <PublishOpsGrid
        ops={ops}
        pagination={pagination}
        loading={loading}
        selection={selection}
        onSelectionChange={onSelectionChange}
        onRestoreDelete={onRestoreDelete}
      />
      {readOnly ? null : (
        <Field name="comment" label={intl.formatMessage(messages.commentLabel)}>
          <Input
            name="comment"
            type="text"
            placeholder={intl.formatMessage(messages.commentPlaceholder)}
            disabled={submitting}
          />
        </Field>
      )}
    </>
  )
}

function FormAlerts({
  error,
  restoreError,
}: {
  error: string | null
  restoreError?: string | null
}) {
  const alerts = { submit: error, restore: restoreError }
  return Object.entries(alerts).map(([key, message]) =>
    message ? (
      <Alert key={key} variant="destructive">
        {message}
      </Alert>
    ) : null,
  )
}

function SubmitFooter({ disabled }: { disabled: boolean }) {
  return (
    <Panel.Footer>
      <Button
        type="submit"
        variant="primary"
        size="sm"
        startIcon={<Send size={14} />}
        disabled={disabled}
      >
        <FormattedMessage defaultMessage="Publish now" />
      </Button>
    </Panel.Footer>
  )
}

function CloseButton({ onClose }: { onClose: () => void }) {
  const intl = useIntl()
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClose}
      aria-label={intl.formatMessage(messages.close)}
    >
      <X size={14} />
    </Button>
  )
}
