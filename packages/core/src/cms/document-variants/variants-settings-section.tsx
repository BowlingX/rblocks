'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { FormattedMessage, useIntl } from 'react-intl'
import { useSearchParams } from 'react-router'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { useCurrentUserPermissions } from '#app/auth/use-current-user-permissions.js'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { JsonForm } from '#ui/form/json-form'
import { Panel } from '#ui/panel'

import { AddVariantForm } from './add-variant-form.js'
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
import { withEditingAffordances } from './variants-ui-schema.js'

interface VariantsSettingsSectionProps {
  documentId: string
}

interface FormActionsProps {
  saving: boolean
  isDirty: boolean
  onReset: () => void
}

function FormActions({ saving, isDirty, onReset }: FormActionsProps) {
  const disabled = saving || !isDirty
  return (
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
  const { variants, activeVariant, loadFailed } = useDocumentVariants(
    documentId,
    activeId,
  )
  const { formData, setFormData, isDirty, loading, saving, save, reset } =
    useVariantsForm(documentId)

  // Renaming, scheduling, reordering and deleting assert `document_publish`;
  // listing, switching, publishing and creating need only `content_write`.
  const { can } = useCurrentUserPermissions()
  const canManage = can('document_publish')

  const handleChange = useCallback(
    (event: IChangeEvent<VariantsArrayFormData>) => {
      if (event.formData) setFormData(event.formData)
    },
    [setFormData],
  )

  const actions = useMemo(
    () => <FormActions saving={saving} isDirty={isDirty} onReset={reset} />,
    [saving, isDirty, reset],
  )

  const uiSchema = useMemo(
    () => withEditingAffordances(variantsArraySchemaProps.uiSchema, canManage),
    [variantsArraySchemaProps.uiSchema, canManage],
  )

  const orderIndexes = useMemo(
    () => variants.map((variant) => variant.orderIndex),
    [variants],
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
        uiSchema={uiSchema}
        validator={variantsArraySchemaProps.validator}
        formData={formData}
        onChange={handleChange}
        onSubmit={save}
        readonly={!canManage}
      >
        {canManage ? actions : null}
      </JsonForm>
      {canManage ? null : (
        <AddVariantForm documentId={documentId} orderIndexes={orderIndexes} />
      )}
    </>
  )
}
