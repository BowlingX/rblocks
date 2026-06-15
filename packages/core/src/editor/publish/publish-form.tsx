'use client'

import { useCallback, useRef } from 'react'

import { Form, type FormActions } from '@base-ui/react/form'
import { Send, X } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import type { PublishSummary } from '#cms/publish'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { Input } from '#ui/form/input'
import { Panel } from '#ui/panel'

import { messages } from './publish-form.lang.js'
import styles from './publish-form.module.css'
import { PublishOpsList } from './publish-ops-list.js'

const EMPTY_OPS: never[] = []

interface PublishFormValues {
  comment: string
}

interface PublishFormProps {
  draft: PublishSummary | null
  loading: boolean
  submitting: boolean
  error: string | null
  onSubmitNow: (comment: string | null) => Promise<boolean>
  onClose: () => void
}

function nullIfEmpty(s: string): string | null {
  const trimmed = s.trim()
  return trimmed === '' ? null : trimmed
}

export function PublishForm(props: PublishFormProps) {
  const intl = useIntl()
  const { draft, loading, submitting, error, onSubmitNow, onClose } = props

  const actionsRef = useRef<FormActions>(null)

  const ops = draft?.ops.filter((op) => op.status === 'pending') ?? EMPTY_OPS
  const hasOps = ops.length > 0
  const canSubmit = !submitting && hasOps

  const onFormSubmit = useCallback(
    async (values: PublishFormValues) => {
      const submitted = await onSubmitNow(nullIfEmpty(values.comment))
      if (submitted) onClose()
    },
    [onSubmitNow, onClose],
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
          <PublishOpsList ops={ops} loading={loading} />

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
          {error ? <Alert variant="destructive">{error}</Alert> : null}
        </Panel.Body>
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
