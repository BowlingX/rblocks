'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { Button } from '#ui/button'
import {
  CustomControlProvider,
  JsonForm,
  useFormSubmitState,
  useJsonFormState,
} from '#ui/form/json-form'
import { Menu } from '#ui/menu'

import { FormDialog } from '../form-dialog.js'
import { providerControls } from './provider-controls.js'
import { ProviderEndpoints } from './provider-endpoints.js'
import {
  type ProviderFormData,
  createProviderDefinition,
} from './provider-schema.js'
import {
  PROVIDER_TEMPLATES,
  type ProviderTemplate,
} from './provider-templates.js'
import { messages } from './providers.lang.js'
import { providerFormData, useProviderSubmit } from './use-provider-submit.js'

interface TemplateSelect {
  onSelect: (template: ProviderTemplate) => void
}

function TemplateMenuItem({
  template,
  onSelect,
}: TemplateSelect & { template: ProviderTemplate }) {
  const handleClick = useCallback(
    () => onSelect(template),
    [onSelect, template],
  )
  return <Menu.Item onClick={handleClick}>{template.label}</Menu.Item>
}

function TemplateMenu({ onSelect }: TemplateSelect) {
  const intl = useIntl()
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <Button variant="ghost" size="sm">
            {intl.formatMessage(messages.fromTemplate)}
          </Button>
        }
      />
      <Menu.Portal>
        <Menu.Positioner align="start">
          <Menu.Popup>
            {PROVIDER_TEMPLATES.map((template) => (
              <TemplateMenuItem
                key={template.id}
                template={template}
                onSelect={onSelect}
              />
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

interface ProviderFormProps {
  provider: IdentityProviderRowFragment | null
  title: string
  onClose: () => void
}

function ProviderForm({ provider, title, onClose }: ProviderFormProps) {
  const intl = useIntl()
  const hasClientSecret = Boolean(provider?.hasClientSecret)
  const schemaProps = useFormSchemaProps(
    useCallback(
      (shape: IntlShape) =>
        createProviderDefinition(shape, hasClientSecret, Boolean(provider)),
      [hasClientSecret, provider],
    ),
  )
  const initial = useMemo(() => providerFormData(provider), [provider])
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()
  const { formData, handleChange, formKey } = useJsonFormState(
    initial,
    clearExtraErrors,
  )
  const submit = useProviderSubmit(provider)

  const applyTemplate = useCallback(
    (template: ProviderTemplate) => {
      handleChange({
        formData: {
          ...formData,
          displayName: formData.displayName || template.label,
          providerId: formData.providerId || template.providerId,
          issuer: template.issuer,
          scopes: [...template.scopes],
        },
      } as IChangeEvent<ProviderFormData>)
    },
    [formData, handleChange],
  )

  const handleSubmit = useCallback(
    async (event: IChangeEvent<ProviderFormData>) => {
      if (!event.formData) return
      setSubmitting(true)
      try {
        const errors = await submit(event.formData)
        if (errors) setExtraErrors(errors)
        else onClose()
      } finally {
        setSubmitting(false)
      }
    },
    [submit, setSubmitting, setExtraErrors, onClose],
  )

  return (
    <CustomControlProvider controls={providerControls}>
      <JsonForm<ProviderFormData>
        key={formKey}
        title={title}
        aria-label={title}
        schema={schemaProps.jsonSchema}
        uiSchema={schemaProps.uiSchema}
        validator={schemaProps.validator}
        formData={formData}
        extraErrors={extraErrors}
        onChange={handleChange}
        onSubmit={handleSubmit}
      >
        <ProviderEndpoints
          issuer={formData.issuer}
          callbackUrl={provider?.callbackUrl}
        />
        <FormActions
          panel
          submitting={submitting}
          leading={provider ? null : <TemplateMenu onSelect={applyTemplate} />}
          label={intl.formatMessage(messages.save)}
          submittingLabel={intl.formatMessage(messages.saving)}
          onCancel={onClose}
        />
      </JsonForm>
    </CustomControlProvider>
  )
}

export interface ProviderFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete?: (open: boolean) => void
  /** Existing provider to edit; omitted when creating. */
  provider?: IdentityProviderRowFragment | null
}

export function ProviderFormDialog({
  open,
  onOpenChange,
  onOpenChangeComplete,
  provider,
}: ProviderFormDialogProps) {
  const intl = useIntl()
  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const title = provider
    ? intl.formatMessage(messages.editTitle, {
        name: provider.displayName ?? '',
      })
    : intl.formatMessage(messages.createTitle)

  return (
    <FormDialog
      open={open}
      onClose={close}
      onOpenChangeComplete={onOpenChangeComplete}
      label={title}
      size="lg"
    >
      <ProviderForm
        key={provider?.rowId ?? 'new'}
        provider={provider ?? null}
        title={title}
        onClose={close}
      />
    </FormDialog>
  )
}
