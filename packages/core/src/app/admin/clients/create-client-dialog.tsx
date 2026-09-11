'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'
import { type IntlShape, useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { ErrorCode } from '#errors'
import { type PropsOf, defineComponent, field } from '#schema'
import {
  CustomControlProvider,
  JsonForm,
  useErrorSchema,
  useFormSubmit,
  useJsonFormState,
} from '#ui/form/json-form'

import type { IssuedSecret } from './client-secret-dialog.js'

import { FormDialog } from '../form-dialog.js'
import { CreateMachineClientMutation } from '../operations.js'
import { messages } from './clients.lang.js'
import { clientControls, clientCustomField } from './scope-checklist.js'
import { CLIENT_REFETCH } from './use-client-actions.js'

function createClientDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'machineClient',
    props: field.object({
      name: field
        .string({ label: intl.formatMessage(messages.nameLabel) })
        .min(1),
      clientId: field
        .string({
          label: intl.formatMessage(messages.clientIdLabel),
          description: intl.formatMessage(messages.clientIdDescription),
        })
        .optional(),
      scopes: clientCustomField(field.array(field.string()).min(1), {
        label: intl.formatMessage(messages.scopesLabel),
        control: { name: 'scopes' },
      }),
    }),
  })
}

type ClientFormData = PropsOf<ReturnType<typeof createClientDefinition>>

const INITIAL: ClientFormData = {
  name: '',
  clientId: '',
  scopes: ['publish:read', 'content:read_published'],
}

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
  const toErrorSchema = useErrorSchema(FIELD_BY_CODE)
  const schemaProps = useFormSchemaProps(createClientDefinition)
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useFormSubmit(toErrorSchema)
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    INITIAL,
    clearExtraErrors,
  )
  const [create] = useMutation(CreateMachineClientMutation, {
    refetchQueries: CLIENT_REFETCH,
    fetchPolicy: 'no-cache',
  })
  const close = useCallback(() => {
    onClose()
    reset()
    clearExtraErrors()
  }, [onClose, reset, clearExtraErrors])

  const handleSubmit = useCallback(
    async (event: IChangeEvent<ClientFormData>) => {
      const data = event.formData
      if (!data) return
      const created = await submit(async () => {
        const result = await create({
          variables: {
            input: {
              name: data.name,
              clientId: data.clientId || null,
              scopes: data.scopes,
            },
          },
        })
        const payload = result.data?.createMachineClient
        if (payload?.client) {
          onCreated({
            clientId: payload.client.clientId,
            name: payload.client.name || payload.client.clientId,
            clientSecret: payload.clientSecret,
          })
        }
      })
      if (created) close()
    },
    [create, onCreated, close, submit],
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
