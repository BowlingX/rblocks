'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import { Form, type FormActions } from '@base-ui/react/form'
import { Send, X } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import type { FailedPublish, PublishSummary } from '#cms/publish'
import type { RowSelectionState } from '#ui/data-grid'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'

import { PublishFailedBanner } from './publish-failed-banner.js'
import { messages } from './publish-form.lang.js'
import styles from './publish-form.module.css'
import { PublishOpsGrid } from './publish-ops-grid.js'

const EMPTY_OPS: never[] = []

interface PublishFormValues {
  comment: string
}

interface PublishFormProps {
  draft: PublishSummary | null
  loading: boolean
  submitting: boolean
  error: string | null
  latestFailed: FailedPublish | null
  onSubmitNow: (comment: string | null, opIds: string[]) => Promise<boolean>
  onClose: () => void
}

function nullIfEmpty(s: string): string | null {
  const trimmed = s.trim()
  return trimmed === '' ? null : trimmed
}

export function PublishForm(props: PublishFormProps) {
  const intl = useIntl()
  const {
    draft,
    loading,
    submitting,
    error,
    latestFailed,
    onSubmitNow,
    onClose,
  } = props

  const actionsRef = useRef<FormActions>(null)

  const ops = useMemo(
    () => draft?.ops.filter((op) => op.status === 'pending') ?? EMPTY_OPS,
    [draft],
  )
  const hasOps = ops.length > 0

  const [deselected, setDeselected] = useState<Set<string>>(() => new Set())

  const { selection, selectedIds } = useMemo(() => {
    const map: RowSelectionState = {}
    const ids: string[] = []
    for (const op of ops) {
      const isSelected = !deselected.has(op.rowId)
      map[op.rowId] = isSelected
      if (isSelected) ids.push(op.rowId)
    }
    return { selection: map, selectedIds: ids }
  }, [ops, deselected])

  const onSelectionChange = useCallback(
    (next: RowSelectionState) => {
      setDeselected(() => {
        const d = new Set<string>()
        for (const op of ops) if (!next[op.rowId]) d.add(op.rowId)
        return d
      })
    },
    [ops],
  )

  const showBanner = !hasOps && latestFailed !== null
  const canSubmit = !submitting && selectedIds.length > 0

  const onFormSubmit = useCallback(
    async (values: PublishFormValues) => {
      const submitted = await onSubmitNow(
        nullIfEmpty(values.comment),
        selectedIds,
      )
      if (submitted) onClose()
    },
    [onSubmitNow, onClose, selectedIds],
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
          {showBanner ? (
            <PublishFailedBanner errorReason={latestFailed.errorReason} />
          ) : (
            <>
              <PublishOpsGrid
                ops={ops}
                loading={loading}
                selection={selection}
                onSelectionChange={onSelectionChange}
              />
              <Field
                name="comment"
                label={intl.formatMessage(messages.commentLabel)}
              >
                <Input
                  name="comment"
                  type="text"
                  placeholder={intl.formatMessage(messages.commentPlaceholder)}
                  disabled={submitting}
                />
              </Field>
            </>
          )}
          {error ? <Alert variant="destructive">{error}</Alert> : null}
        </Panel.Body>
        {showBanner ? null : (
          <Panel.Footer>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              startIcon={<Send size={14} />}
              disabled={!canSubmit}
            >
              <FormattedMessage defaultMessage="Publish now" />
            </Button>
          </Panel.Footer>
        )}
      </Panel.Root>
    </Form>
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
