'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useApolloClient } from '@apollo/client/react'
import { isEqual } from 'es-toolkit'
import { type IntlShape, useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { compactNodes } from '#cms/restore/use-compact-nodes.js'
import { defineComponent, field } from '#schema'
import {
  type FormDialogFrameProps,
  SubjectFormDialog,
} from '#ui/form/form-dialog'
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
  redirectUrisField,
  scopesField,
  switchField,
} from './client-form-schema.js'
import { messages } from './clients.lang.js'
import { clientControls } from './scope-checklist.js'
import { clientName } from './use-client-actions.js'

/**
 * Redirect URIs and consent belong to app clients only, and session handoff to
 * native ones, so the shape varies; the form is schema-driven, which is why the
 * values are typed by hand.
 */
interface ClientEditFormData {
  name: string
  scopes: string[]
  redirectUris?: string[]
  skipConsent?: boolean
  sessionHandoff?: boolean
  keys?: Exclude<KeySource, { source: 'secret' }>
}

type EditShape = 'app' | 'keys' | 'machine'

function shapeOf(client: OauthClientRowFragment): EditShape {
  if (client.kind === 'app') return 'app'
  return client.tokenEndpointAuthMethod === 'private_key_jwt'
    ? 'keys'
    : 'machine'
}

function editProps(intl: IntlShape, shape: EditShape, canHandOff: boolean) {
  const scopes = scopesField(intl, shape === 'app')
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
    redirectUris: redirectUrisField(intl),
    skipConsent: switchField(intl, 'skipConsent'),
    ...(canHandOff && { sessionHandoff: switchField(intl, 'sessionHandoff') }),
  })
}

function createEditDefinition(
  intl: IntlShape,
  shape: EditShape,
  canHandOff: boolean,
) {
  return defineComponent({
    type: 'oauthClientEdit',
    props: editProps(intl, shape, canHandOff),
  })
}

const shapeValues = {
  app: (client) => ({
    redirectUris: compactNodes(client.redirectUris),
    skipConsent: client.skipConsent ?? false,
    ...(client.sessionHandoff != null && {
      sessionHandoff: client.sessionHandoff,
    }),
  }),
  keys: (client) => ({
    keys: client.jwksUri
      ? { source: 'jwksUri', jwksUri: client.jwksUri }
      : { source: 'jwks', jwks: JSON.stringify(client.jwks, null, 2) },
  }),
  machine: () => ({}),
} satisfies Record<
  EditShape,
  (client: OauthClientRowFragment) => Partial<ClientEditFormData>
>

function initialValues(
  client: OauthClientRowFragment,
  shape: EditShape,
): ClientEditFormData {
  return {
    name: clientName(client),
    scopes: compactNodes(client.scopes),
    ...shapeValues[shape](client),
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
  const canHandOff = client.sessionHandoff != null
  const schemaProps = useFormSchemaProps(
    useCallback(
      (formIntl: IntlShape) =>
        createEditDefinition(formIntl, shape, canHandOff),
      [shape, canHandOff],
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
  const apollo = useApolloClient()

  const handleSubmit = useCallback(
    async (event: IChangeEvent<ClientEditFormData>) => {
      const data = event.formData
      if (!data) return
      const saved = await submit(() =>
        apollo.mutate({
          mutation: UpdateOauthClientMutation,
          variables: {
            clientId: client.clientId,
            input: {
              name: data.name,
              scopes: data.scopes,
              redirectUris: data.redirectUris ?? null,
              skipConsent: data.skipConsent ?? null,
              sessionHandoff: data.sessionHandoff ?? null,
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
    [apollo, client.clientId, initial.keys, submit, toast, intl, onClose],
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

export interface EditClientDialogProps extends FormDialogFrameProps {
  client: OauthClientRowFragment | null
}

export function EditClientDialog({ client, ...frame }: EditClientDialogProps) {
  return (
    <SubjectFormDialog
      {...frame}
      size="md"
      subject={client}
      title={messages.editTitle}
      name={client && clientName(client)}
      subjectKey={client?.clientId}
    >
      {({ subject, ...form }) => <EditClientForm {...form} client={subject} />}
    </SubjectFormDialog>
  )
}
