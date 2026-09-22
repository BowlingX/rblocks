'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { Button } from '#ui/button'
import { FormDialog } from '#ui/form/form-dialog'
import {
  CustomControlProvider,
  JsonForm,
  useFormSubmit,
  useJsonFormState,
} from '#ui/form/json-form'
import { Menu } from '#ui/menu'

import { providerControls } from './provider-controls.js'
import { ProviderEndpoints } from './provider-endpoints.js'
import {
  type ProviderFormData,
  createProviderDefinition,
} from './provider-schema.js'
import {
  DEFAULT_SCOPES,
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
                key={template.providerId}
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
  const { extraErrors, setExtraErrors, submitting, submit, clearExtraErrors } =
    useFormSubmit()
  const { formData, handleChange, setValues, formKey } = useJsonFormState(
    initial,
    clearExtraErrors,
  )
  const saveProvider = useProviderSubmit(provider)

  const applyTemplate = useCallback(
    (template: ProviderTemplate) => {
      setValues({
        ...formData,
        displayName: formData.displayName || template.label,
        providerId: formData.providerId || template.providerId,
        issuer: template.issuer,
        scopes: [...DEFAULT_SCOPES],
      })
    },
    [formData, setValues],
  )

  const handleSubmit = useCallback(
    async (event: IChangeEvent<ProviderFormData>) => {
      const data = event.formData
      if (!data) return
      await submit(async () => {
        const errors = await saveProvider(data)
        if (errors) setExtraErrors(errors)
        else onClose()
      })
    },
    [submit, saveProvider, setExtraErrors, onClose],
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
  onClose: () => void
  onOpenChangeComplete?: (open: boolean) => void
  /** Existing provider to edit; omitted when creating. */
  provider?: IdentityProviderRowFragment | null
}

export function ProviderFormDialog({
  open,
  onClose,
  onOpenChangeComplete,
  provider,
}: ProviderFormDialogProps) {
  const intl = useIntl()
  const title = provider
    ? intl.formatMessage(messages.editTitle, {
        name: provider.displayName ?? '',
      })
    : intl.formatMessage(messages.createTitle)

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onOpenChangeComplete={onOpenChangeComplete}
      label={title}
      size="lg"
    >
      <ProviderForm
        key={provider?.rowId ?? 'new'}
        provider={provider ?? null}
        title={title}
        onClose={onClose}
      />
    </FormDialog>
  )
}
