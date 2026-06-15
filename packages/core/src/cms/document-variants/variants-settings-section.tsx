'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { FormattedMessage, useIntl } from 'react-intl'
import { useSearchParams } from 'react-router'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { JsonForm } from '#ui/form/json-form'
import { Panel } from '#ui/panel'

import { PublishVariantButton } from './publish-variant-button.js'
import { UnpublishVariantButton } from './unpublish-variant-button.js'
import { useDocumentVariants } from './use-document-variants.js'
import { useVariantsForm } from './use-variants-form.js'
import {
  type VariantsArrayFormData,
  useVariantsArraySchemaProps,
} from './variant-schema.js'
import { VariantSwitcherSelect } from './variant-switcher-select.js'
import { messages } from './variants-settings-section.lang.js'

interface VariantsSettingsSectionProps {
  documentId: string
}

interface FormActionsProps {
  saveError: string | null
  saving: boolean
  isDirty: boolean
  onReset: () => void
}

function FormActions({
  saveError,
  saving,
  isDirty,
  onReset,
}: FormActionsProps) {
  const disabled = saving || !isDirty
  return (
    <>
      {saveError ? <Alert variant="destructive">{saveError}</Alert> : null}
      <Panel.Footer>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onReset}
          disabled={disabled}
        >
          <FormattedMessage defaultMessage="Reset" />
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={disabled}>
          {saving ? (
            <FormattedMessage defaultMessage="Saving…" />
          ) : (
            <FormattedMessage defaultMessage="Save" />
          )}
        </Button>
      </Panel.Footer>
    </>
  )
}

interface ActiveVariantPanelProps {
  documentId: string
  activeVariant: DocumentVariantData | null
}

function ActiveVariantPanel({
  documentId,
  activeVariant,
}: ActiveVariantPanelProps) {
  const intl = useIntl()
  return (
    <Panel.Root>
      <Panel.Header title={intl.formatMessage(messages.activeVariantTitle)} />
      <Panel.Body gap="lg">
        <VariantSwitcherSelect documentId={documentId} />
        {activeVariant?.status === 'draft' ? (
          <PublishVariantButton variant={activeVariant} />
        ) : null}
        {activeVariant && activeVariant.status !== 'draft' ? (
          <UnpublishVariantButton variant={activeVariant} />
        ) : null}
      </Panel.Body>
    </Panel.Root>
  )
}

function VariantsPlaceholderPanel({ loadFailed }: { loadFailed: boolean }) {
  const intl = useIntl()
  return (
    <Panel.Root>
      <Panel.Body>
        {loadFailed ? (
          <Alert variant="destructive">
            {intl.formatMessage(messages.loadVariantsFailed)}
          </Alert>
        ) : (
          <FormattedMessage defaultMessage="Loading variants…" />
        )}
      </Panel.Body>
    </Panel.Root>
  )
}

export function VariantsSettingsSection({
  documentId,
}: VariantsSettingsSectionProps) {
  const intl = useIntl()
  const variantsArraySchemaProps = useVariantsArraySchemaProps()
  const [params] = useSearchParams()
  const activeId = params.get('v')
  const { activeVariant, loadFailed } = useDocumentVariants(
    documentId,
    activeId,
  )
  const {
    formData,
    setFormData,
    isDirty,
    loading,
    saving,
    error: saveError,
    save,
    reset,
  } = useVariantsForm(documentId)

  const handleChange = useCallback(
    (event: IChangeEvent<VariantsArrayFormData>) => {
      if (event.formData) setFormData(event.formData)
    },
    [setFormData],
  )

  const actions = useMemo(
    () => (
      <FormActions
        saveError={saveError}
        saving={saving}
        isDirty={isDirty}
        onReset={reset}
      />
    ),
    [saveError, saving, isDirty, reset],
  )

  const empty = formData.variants.length === 0
  if (empty && (loadFailed || loading)) {
    return <VariantsPlaceholderPanel loadFailed={loadFailed} />
  }

  return (
    <>
      <ActiveVariantPanel
        documentId={documentId}
        activeVariant={activeVariant}
      />
      <JsonForm<VariantsArrayFormData>
        title={intl.formatMessage(messages.variantsTitle)}
        schema={variantsArraySchemaProps.jsonSchema}
        uiSchema={variantsArraySchemaProps.uiSchema}
        validator={variantsArraySchemaProps.validator}
        formData={formData}
        onChange={handleChange}
        onSubmit={save}
      >
        {actions}
      </JsonForm>
    </>
  )
}
