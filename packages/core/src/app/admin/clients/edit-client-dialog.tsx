'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'
import { type IntlShape, useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { defineComponent, field } from '#schema'
import { FormDialog } from '#ui/form/form-dialog'
import {
  CustomControlProvider,
  JsonForm,
  useErrorSchema,
  useFormSubmit,
  useJsonFormState,
} from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import { UpdateOauthClientMutation } from '../operations.js'
import { redirectUriList } from './client-form-schema.js'
import { messages } from './clients.lang.js'
import { clientControls, clientCustomField } from './scope-checklist.js'
import { clientName } from './use-client-actions.js'

/**
 * Redirect URIs and consent belong to app clients only, so the shape varies;
 * the form is schema-driven, which is why the values are typed by hand.
 */
interface ClientEditFormData {
  name: string
  scopes: string[]
  redirectUris?: string[]
  skipConsent?: boolean
}

function createEditDefinition(intl: IntlShape, app: boolean) {
  const scopes = clientCustomField(field.array(field.string()).min(1), {
    label: intl.formatMessage(messages.scopesLabel),
    control: { name: 'scopes', options: { app } },
  })
  const name = field
    .string({ label: intl.formatMessage(messages.nameLabel) })
    .min(1)
  return defineComponent({
    type: 'oauthClientEdit',
    props: app
      ? field.object({
          name,
          scopes,
          redirectUris: clientCustomField(redirectUriList, {
            label: intl.formatMessage(messages.redirectUrisLabel),
            description: intl.formatMessage(messages.redirectUrisDescription),
            control: { name: 'tags', options: { domains: false } },
          }),
          skipConsent: field.boolean({
            widget: 'switch',
            label: intl.formatMessage(messages.skipConsentLabel),
            placeholder: intl.formatMessage(messages.skipConsentPlaceholder),
            description: intl.formatMessage(messages.skipConsentDescription),
          }),
        })
      : field.object({ name, scopes }),
  })
}

interface EditClientFormProps {
  client: OauthClientRowFragment
  title: string
  onClose: () => void
}

function EditClientForm({ client, title, onClose }: EditClientFormProps) {
  const intl = useIntl()
  const toast = useToast()
  const isApp = client.kind === 'app'
  const schemaProps = useFormSchemaProps(
    useCallback(
      (shape: IntlShape) => createEditDefinition(shape, isApp),
      [isApp],
    ),
  )
  const toErrorSchema = useErrorSchema()
  const initial = useMemo<ClientEditFormData>(
    () => ({
      name: clientName(client),
      scopes: (client.scopes ?? []).filter((scope) => scope !== null),
      ...(isApp
        ? {
            redirectUris: (client.redirectUris ?? []).filter(
              (uri) => uri !== null,
            ),
            skipConsent: client.skipConsent ?? false,
          }
        : {}),
    }),
    [client, isApp],
  )
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useFormSubmit(toErrorSchema)
  const { formData, handleChange, formKey } = useJsonFormState(
    initial,
    clearExtraErrors,
  )
  const [update] = useMutation(UpdateOauthClientMutation)

  const handleSubmit = useCallback(
    async (event: IChangeEvent<ClientEditFormData>) => {
      const data = event.formData
      if (!data) return
      const saved = await submit(() =>
        update({
          variables: {
            clientId: client.clientId,
            input: {
              name: data.name,
              scopes: data.scopes,
              redirectUris: data.redirectUris ?? null,
              skipConsent: data.skipConsent ?? null,
            },
          },
        }),
      )
      if (!saved) return
      toast.add({
        title: intl.formatMessage(messages.saved, { name: data.name }),
        type: 'success',
      })
      onClose()
    },
    [update, client.clientId, submit, toast, intl, onClose],
  )

  return (
    <CustomControlProvider controls={clientControls}>
      <JsonForm<ClientEditFormData>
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
        <FormActions
          panel
          submitting={submitting}
          label={intl.formatMessage(messages.editSubmit)}
          submittingLabel={intl.formatMessage(messages.saving)}
          onCancel={onClose}
        />
      </JsonForm>
    </CustomControlProvider>
  )
}

export interface EditClientDialogProps {
  open: boolean
  client: OauthClientRowFragment | null
  onClose: () => void
  onOpenChangeComplete?: (open: boolean) => void
}

export function EditClientDialog({
  open,
  client,
  onClose,
  onOpenChangeComplete,
}: EditClientDialogProps) {
  const intl = useIntl()
  const title = intl.formatMessage(messages.editTitle, {
    name: client ? clientName(client) : '',
  })
  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onOpenChangeComplete={onOpenChangeComplete}
      label={title}
      size="md"
    >
      {client ? (
        <EditClientForm
          key={client.clientId}
          client={client}
          title={title}
          onClose={onClose}
        />
      ) : null}
    </FormDialog>
  )
}
