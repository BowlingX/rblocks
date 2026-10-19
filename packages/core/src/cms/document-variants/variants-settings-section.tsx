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
import { skeletonBar } from '#ui/shared/skeleton.js'

import { AddVariantForm } from './add-variant-form.js'
import { EditDraftVariantForm } from './edit-draft-variant-form.js'
import { PublishVariantButton } from './publish-variant-button.js'
import { UnpublishVariantButton } from './unpublish-variant-button.js'
import { useDocumentVariants } from './use-document-variants.js'
import {
  type VariantsFormController,
  useVariantsForm,
} from './use-variants-form.js'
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

function VariantPublishAction({
  variant,
}: {
  variant: DocumentVariantData | null
}) {
  if (!variant) {
    return <span aria-hidden className={skeletonBar({ shape: 'button' })} />
  }
  return variant.status === 'draft' ? (
    <PublishVariantButton variant={variant} />
  ) : (
    <UnpublishVariantButton variant={variant} />
  )
}

function ActiveVariantPanel({
  documentId,
  activeVariant,
}: ActiveVariantPanelProps) {
  const intl = useIntl()
  return (
    <Panel.Root>
      <Panel.Header title={intl.formatMessage(messages.variantsTitle)} />
      <Panel.Body gap="lg">
        <VariantSwitcherSelect documentId={documentId} />
        <VariantPublishAction variant={activeVariant} />
      </Panel.Body>
    </Panel.Root>
  )
}

function DraftVariantEditor({
  variant,
}: {
  variant: DocumentVariantData | null
}) {
  if (variant?.status !== 'draft') return null
  return <EditDraftVariantForm key={variant.rowId} variant={variant} />
}

function VariantsLoadFailedPanel() {
  const intl = useIntl()
  return (
    <Panel.Root>
      <Panel.Body>
        <Alert variant="destructive">
          {intl.formatMessage(messages.loadVariantsFailed)}
        </Alert>
      </Panel.Body>
    </Panel.Root>
  )
}

function VariantsListForm({ form }: { form: VariantsFormController }) {
  const intl = useIntl()
  const variantsArraySchemaProps = useVariantsArraySchemaProps()

  const handleChange = useCallback(
    (event: IChangeEvent<VariantsArrayFormData>) => {
      if (event.formData) form.setFormData(event.formData)
    },
    [form],
  )

  return (
    <JsonForm<VariantsArrayFormData>
      title={intl.formatMessage(messages.variantsFormTitle)}
      schema={variantsArraySchemaProps.jsonSchema}
      uiSchema={variantsArraySchemaProps.uiSchema}
      validator={variantsArraySchemaProps.validator}
      formData={form.formData}
      onChange={handleChange}
      onSubmit={form.save}
    >
      <FormActions
        saving={form.saving}
        isDirty={form.isDirty}
        onReset={form.reset}
      />
    </JsonForm>
  )
}

interface VariantEditingProps {
  documentId: string
  form: VariantsFormController
  variants: DocumentVariantData[]
  activeVariant: DocumentVariantData | null
}

function VariantEditing({
  documentId,
  form,
  variants,
  activeVariant,
}: VariantEditingProps) {
  // Reordering, deleting and touching published variants assert
  // `document_publish`; listing, switching, publishing, creating and editing
  // unpublished drafts need only `content_write`.
  const { can } = useCurrentUserPermissions()
  const orderIndexes = useMemo(
    () => variants.map((variant) => variant.orderIndex),
    [variants],
  )
  if (can('document_publish')) return <VariantsListForm form={form} />
  return (
    <>
      <DraftVariantEditor variant={activeVariant} />
      <AddVariantForm documentId={documentId} orderIndexes={orderIndexes} />
    </>
  )
}

export function VariantsSettingsSection({
  documentId,
}: VariantsSettingsSectionProps) {
  const [params] = useSearchParams()
  const { variants, activeVariant, loadFailed } = useDocumentVariants(
    documentId,
    params.get('v'),
  )
  const form = useVariantsForm(documentId)

  const empty = form.formData.variants.length === 0
  if (empty && loadFailed) return <VariantsLoadFailedPanel />
  return (
    <>
      <ActiveVariantPanel
        documentId={documentId}
        activeVariant={activeVariant}
      />
      {empty && form.loading ? null : (
        <VariantEditing
          documentId={documentId}
          form={form}
          variants={variants}
          activeVariant={activeVariant}
        />
      )}
    </>
  )
}
