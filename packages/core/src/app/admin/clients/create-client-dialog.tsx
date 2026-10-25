'use client'

import { useCallback, useRef } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { ErrorCode } from '#errors'
import { FormDialog } from '#ui/form/form-dialog'
import {
  CustomControlProvider,
  JsonForm,
  useErrorSchema,
  useFormSubmit,
  useJsonFormState,
} from '#ui/form/json-form'

import type { ClientFormData, ClientKind } from './client-form-schema.js'
import type { IssuedSecret } from './client-secret-dialog.js'

import { CreateOauthClientMutation } from '../operations.js'
import {
  INITIAL_CLIENT,
  clientFieldPath,
  clientInput,
  createClientDefinition,
} from './client-form-schema.js'
import { messages } from './clients.lang.js'
import { clientControls } from './scope-checklist.js'
import { CLIENT_REFETCH } from './use-client-actions.js'

const FIELD_BY_CODE = { [ErrorCode.SlugConflict]: 'clientId' }

export interface CreateClientDialogProps {
  open: boolean
  onClose: () => void
  onCreated: (secret: IssuedSecret) => void
}

export function CreateClientDialog({
  open,
  onClose,
  onCreated,
}: CreateClientDialogProps) {
  const intl = useIntl()
  const schemaProps = useFormSchemaProps(createClientDefinition)
  const kindRef = useRef<ClientKind>(INITIAL_CLIENT.config.kind)
  const mapPath = useCallback(
    (path: string) => clientFieldPath(kindRef.current, path),
    [],
  )
  const toErrorSchema = useErrorSchema(FIELD_BY_CODE, mapPath)
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useFormSubmit(toErrorSchema)
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    INITIAL_CLIENT,
    clearExtraErrors,
  )
  const apollo = useApolloClient()
  const close = useCallback(() => {
    onClose()
    reset()
    clearExtraErrors()
  }, [onClose, reset, clearExtraErrors])

  const handleSubmit = useCallback(
    async (event: IChangeEvent<ClientFormData>) => {
      const data = event.formData
      if (!data) return
      kindRef.current = data.config.kind
      const created = await submit(async () => {
        const result = await apollo.mutate({
          mutation: CreateOauthClientMutation,
          variables: { input: clientInput(data) },
          refetchQueries: CLIENT_REFETCH,
          fetchPolicy: 'no-cache',
        })
        const payload = result.data?.createOauthClient
        if (payload?.client) {
          onCreated({
            clientId: payload.client.clientId,
            name: payload.client.name || payload.client.clientId,
            clientSecret: payload.clientSecret ?? null,
            signsWithKey:
              data.config.kind === 'machine' &&
              data.config.keys.source !== 'secret',
          })
        }
      })
      if (created) close()
    },
    [apollo, onCreated, close, submit],
  )

  const title = intl.formatMessage(messages.createTitle)

  return (
    <FormDialog open={open} onClose={close} label={title} size="md">
      <CustomControlProvider controls={clientControls}>
        <JsonForm<ClientFormData>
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
            label={intl.formatMessage(messages.createSubmit)}
            submittingLabel={intl.formatMessage(messages.creating)}
            onCancel={close}
          />
        </JsonForm>
      </CustomControlProvider>
    </FormDialog>
  )
}
