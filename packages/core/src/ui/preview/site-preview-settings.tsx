'use client'

import { type ReactNode, useMemo } from 'react'

import type { PreviewContext, PreviewDocumentInfo } from '#preview'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { Panel } from '#ui/panel'

import {
  type PreviewLabel,
  type PreviewSelection,
  previewSelectionField,
  PREVIEW_FORM_CONTEXT,
  previewFormSchemaProps,
} from './preview-selection-schema.js'
import { SitePreviewForm } from './site-preview-form.js'
import styles from './site-preview.module.css'
import { usePreviewSettingsSubmit } from './use-preview-settings-submit.js'

function initialSelection(
  context: PreviewContext,
  document: PreviewDocumentInfo | null,
): PreviewSelection {
  if (document && context.variants.includes(document.variantId))
    return { mode: 'variant', variant: document.variantId }
  return context.at ? { mode: 'date', at: context.at } : { mode: 'automatic' }
}

function SettingsInputs({
  selection,
  documentId,
  context,
}: {
  selection: PreviewSelection
  documentId?: string
  context: PreviewContext
}) {
  return (
    <>
      <input type="hidden" name="action" value="settings" />
      {context.variants.map((id) => (
        <input key={id} type="hidden" name="variantPin" value={id} />
      ))}
      <input type="hidden" name="previewMode" value={selection.mode} />
      <input
        type="hidden"
        name="at"
        value={selection.mode === 'date' ? (selection.at ?? '') : ''}
      />
      <input type="hidden" name="documentId" value={documentId ?? ''} />
      <input
        type="hidden"
        name="variant"
        value={selection.mode === 'variant' ? (selection.variant ?? '') : ''}
      />
    </>
  )
}

/** A fresh settings form is mounted for each opening and each page transition. */
export function PreviewSettings({
  action,
  authUrl,
  context,
  document,
  timezone,
  label,
  exit,
  notice,
  header,
}: {
  action: string
  authUrl?: string
  context: PreviewContext
  document: PreviewDocumentInfo | null
  timezone: string
  label: PreviewLabel
  exit: ReactNode
  notice: ReactNode
  header: ReactNode
}) {
  const submission = usePreviewSettingsSubmit(action, authUrl)
  const initial = useMemo(
    () => ({ selection: initialSelection(context, document) }),
    [context, document],
  )
  const { formData, handleChange } = useJsonFormState(initial)
  const { selection } = formData
  const form = useMemo(
    () =>
      previewFormSchemaProps({
        selection: previewSelectionField({
          label,
          timezone,
          variantId: document?.variantId,
          options:
            document?.variants.map(({ id, name }) => ({
              value: id,
              label: name,
            })) ?? [],
        }),
      }),
    [label, timezone, document],
  )
  return (
    <SitePreviewForm action={action} onSubmit={submission.submit}>
      <SettingsInputs
        selection={selection}
        documentId={document?.documentId}
        context={context}
      />
      <Panel.Root>
        {header}
        <Panel.Body gap="md">
          {submission.error ? (
            <Alert variant="destructive">{label(submission.error)}</Alert>
          ) : null}
          {notice}
          <JsonForm
            schema={form.jsonSchema}
            uiSchema={form.uiSchema}
            validator={form.validator}
            formContext={PREVIEW_FORM_CONTEXT}
            formData={formData}
            onChange={handleChange}
            plain
            tagName="div"
          >
            <span />
          </JsonForm>
          <p className={styles['hint']}>
            {label(selection.mode === 'variant' ? 'pinHelp' : 'scheduleHelp')}
          </p>
        </Panel.Body>
        <Panel.Footer className={styles['actions']}>
          <Button
            type="submit"
            size="sm"
            variant="primary"
            disabled={
              submission.pending ||
              (selection.mode === 'variant' && !selection.variant)
            }
            aria-busy={submission.pending}
          >
            {label(submission.pending ? 'applying' : 'apply')}
          </Button>
          {exit}
        </Panel.Footer>
      </Panel.Root>
    </SitePreviewForm>
  )
}
