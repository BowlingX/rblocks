'use client'

import { type ReactNode, useMemo } from 'react'

import type { PreviewContext, PreviewDocumentInfo } from '#preview'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { useJsonFormState } from '#ui/form/json-form'
import { Panel } from '#ui/panel'
import { Text } from '#ui/text'
import { getSystemTimeZone } from '#utils/system-time-zone.js'

import { PreviewForm } from './preview-form.js'
import {
  type PreviewLabel,
  type PreviewSelection,
  previewSelectionField,
} from './preview-selection-schema.js'
import {
  initialSelection,
  pinsOtherDocuments,
  settingsFields,
} from './preview-settings-fields.js'
import { SitePreviewForm } from './site-preview-form.js'
import styles from './site-preview.module.css'
import { usePreviewSettingsSubmit } from './use-preview-settings-submit.js'

interface StatusProps {
  context: PreviewContext
  label: PreviewLabel
}

function SettingsInputs({
  selection,
  documentId,
}: {
  selection: PreviewSelection
  documentId: string | undefined
}) {
  return Object.entries(settingsFields(selection, documentId)).map(
    ([name, value]) => (
      <input key={name} type="hidden" name={name} value={value} />
    ),
  )
}

function PreviewStatus({
  context,
  document,
  label,
}: StatusProps & { document: PreviewDocumentInfo }) {
  const pinned = context.variants.includes(document.variantId)
  return (
    <span className={styles['headerStatus']}>
      <span>
        {label('renderedVariant')}: <strong>{document.variantName}</strong>
      </span>
      <Text render={<span />} variant="secondary" size="sm" leading="tight">
        {label(pinned ? 'pinned' : 'scheduled')}
      </Text>
    </span>
  )
}

function PreviewNotice({
  context,
  document,
  label,
}: StatusProps & { document: PreviewDocumentInfo | null }) {
  const hasOtherPins = pinsOtherDocuments(context, document)
  return (
    <>
      {document ? null : (
        <Text variant="secondary" size="sm">
          {label('noDocument')}
        </Text>
      )}
      {hasOtherPins ? (
        <Text variant="secondary" size="sm">
          {label('otherPins')}
        </Text>
      ) : null}
    </>
  )
}

function selectionFields(
  label: PreviewLabel,
  document: PreviewDocumentInfo | null,
) {
  return {
    selection: previewSelectionField({
      label,
      timezone: getSystemTimeZone(),
      variantId: document?.variantId,
      options:
        document?.variants.map(({ id, name }) => ({
          value: id,
          label: name,
        })) ?? [],
    }),
  }
}

function SettingsTitle({
  context,
  document,
  label,
}: StatusProps & { document: PreviewDocumentInfo | null }) {
  return document ? (
    <PreviewStatus context={context} document={document} label={label} />
  ) : (
    label('preview')
  )
}

function SettingsActions({
  pending,
  incomplete,
  label,
  exit,
}: {
  pending: boolean
  incomplete: boolean
  label: PreviewLabel
  exit: ReactNode
}) {
  return (
    <Panel.Footer className={styles['actions']}>
      <Button
        type="submit"
        size="sm"
        variant="primary"
        disabled={pending || incomplete}
        aria-busy={pending}
      >
        {label(pending ? 'applying' : 'apply')}
      </Button>
      {exit}
    </Panel.Footer>
  )
}

interface PreviewSettingsProps extends StatusProps {
  action: string
  apply: (data: FormData) => Promise<void>
  document: PreviewDocumentInfo | null
  exit: ReactNode
}

/** A fresh settings form is mounted for each opening and each page transition. */
export function PreviewSettings({
  action,
  apply,
  context,
  document,
  label,
  exit,
}: PreviewSettingsProps) {
  const submission = usePreviewSettingsSubmit(apply)
  const initial = useMemo(
    () => ({ selection: initialSelection(context, document) }),
    [context, document],
  )
  const { formData, handleChange } = useJsonFormState(initial)
  const { selection } = formData
  const fields = useMemo(
    () => selectionFields(label, document),
    [label, document],
  )
  return (
    <SitePreviewForm action={action} onSubmit={submission.submit}>
      <SettingsInputs selection={selection} documentId={document?.documentId} />
      <Panel.Root>
        <Panel.Header
          title={
            <SettingsTitle
              context={context}
              document={document}
              label={label}
            />
          }
        />
        <Panel.Body gap="md">
          {submission.failed ? (
            <Alert variant="destructive">{label('applyFailed')}</Alert>
          ) : null}
          <PreviewNotice context={context} document={document} label={label} />
          <PreviewForm
            fields={fields}
            formData={formData}
            onChange={handleChange}
          />
          <Text variant="secondary" size="sm">
            {label(selection.mode === 'variant' ? 'pinHelp' : 'scheduleHelp')}
          </Text>
        </Panel.Body>
        <SettingsActions
          pending={submission.pending}
          incomplete={selection.mode === 'variant' && !selection.variant}
          label={label}
          exit={exit}
        />
      </Panel.Root>
    </SitePreviewForm>
  )
}
