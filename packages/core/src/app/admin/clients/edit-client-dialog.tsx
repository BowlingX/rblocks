'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'
import { isEqual } from 'es-toolkit'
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
import {
  type KeySource,
  jwksBranch,
  jwksUriBranch,
  keyFieldPath,
  keyInput,
  keySourceMeta,
  redirectUriList,
} from './client-form-schema.js'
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
  keys?: Exclude<KeySource, { source: 'secret' }>
}

type EditShape = 'app' | 'keys' | 'machine'

function shapeOf(client: OauthClientRowFragment): EditShape {
  if (client.kind === 'app') return 'app'
  return client.tokenEndpointAuthMethod === 'private_key_jwt'
    ? 'keys'
    : 'machine'
}

function editProps(intl: IntlShape, shape: EditShape) {
  const scopes = clientCustomField(field.array(field.string()).min(1), {
    label: intl.formatMessage(messages.scopesLabel),
    control: { name: 'scopes', options: { app: shape === 'app' } },
  })
  const name = field
    .string({ label: intl.formatMessage(messages.nameLabel) })
    .min(1)
  if (shape === 'keys') {
    return field.object({
      name,
      scopes,
      keys: field.discriminatedUnion(
        'source',
        [jwksBranch(intl), jwksUriBranch(intl)],
        keySourceMeta(intl),
      ),
    })
  }
  if (shape === 'machine') return field.object({ name, scopes })
  return field.object({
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
}

function createEditDefinition(intl: IntlShape, shape: EditShape) {
  return defineComponent({
    type: 'oauthClientEdit',
    props: editProps(intl, shape),
  })
}

function initialValues(
  client: OauthClientRowFragment,
  shape: EditShape,
): ClientEditFormData {
  const common = {
    name: clientName(client),
    scopes: (client.scopes ?? []).filter((scope) => scope !== null),
  }
  if (shape === 'keys') {
    return {
      ...common,
      keys: client.jwksUri
        ? { source: 'jwksUri', jwksUri: client.jwksUri }
        : { source: 'jwks', jwks: JSON.stringify(client.jwks, null, 2) },
    }
  }
  if (shape === 'machine') return common
  return {
    ...common,
    redirectUris: (client.redirectUris ?? []).filter((uri) => uri !== null),
    skipConsent: client.skipConsent ?? false,
  }
}

interface EditClientFormProps {
  client: OauthClientRowFragment
  title: string
  onClose: () => void
}

function EditClientForm({ client, title, onClose }: EditClientFormProps) {
  const intl = useIntl()
  const toast = useToast()
  const shape = shapeOf(client)
  const schemaProps = useFormSchemaProps(
    useCallback(
      (formIntl: IntlShape) => createEditDefinition(formIntl, shape),
      [shape],
    ),
  )
  const toErrorSchema = useErrorSchema(undefined, keyFieldPath)
  const initial = useMemo(() => initialValues(client, shape), [client, shape])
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
              ...(data.keys && !isEqual(data.keys, initial.keys)
                ? keyInput(data.keys)
                : {}),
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
    [update, client.clientId, initial.keys, submit, toast, intl, onClose],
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
