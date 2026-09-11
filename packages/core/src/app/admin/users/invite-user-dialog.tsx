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
  JsonForm,
  useFormSubmitState,
  useJsonFormState,
} from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import type { RefetchTarget } from './use-user-actions.js'

import { FormDialog } from '../form-dialog.js'
import { InviteUserMutation } from '../operations.js'
import { useAdminErrorSchema } from '../use-admin-error-schema.js'
import { roleField } from './user-status.js'
import { messages } from './users.lang.js'

function createInviteDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'inviteUser',
    props: field.object({
      email: field.email({
        label: intl.formatMessage(messages.emailLabel),
        autocomplete: 'off',
      }),
      name: field
        .string({
          label: intl.formatMessage(messages.nameLabel),
          description: intl.formatMessage(messages.nameDescription),
        })
        .optional(),
      role: roleField(intl),
    }),
  })
}

type InviteFormData = PropsOf<ReturnType<typeof createInviteDefinition>>

const INITIAL: InviteFormData = { email: '', name: '', role: 'user' }

const FIELD_BY_CODE = { [ErrorCode.UserExists]: 'email' }

interface InviteUserFormProps {
  title: string
  onClose: () => void
  refetchQueries: RefetchTarget[]
}

function InviteUserForm({
  title,
  onClose,
  refetchQueries,
}: InviteUserFormProps) {
  const intl = useIntl()
  const toast = useToast()
  const toErrorSchema = useAdminErrorSchema(FIELD_BY_CODE)
  const schemaProps = useFormSchemaProps(createInviteDefinition)
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()
  const { formData, handleChange, formKey } = useJsonFormState(
    INITIAL,
    clearExtraErrors,
  )
  const [invite] = useMutation(InviteUserMutation, { refetchQueries })

  const handleSubmit = useCallback(
    async (event: IChangeEvent<InviteFormData>) => {
      const data = event.formData
      if (!data) return
      setSubmitting(true)
      try {
        await invite({
          variables: {
            input: {
              email: data.email,
              name: data.name || null,
              role: data.role,
            },
          },
        })
        toast.add({
          title: intl.formatMessage(messages.inviteSent, { email: data.email }),
          type: 'success',
        })
        onClose()
      } catch (error) {
        setExtraErrors(toErrorSchema(error))
      } finally {
        setSubmitting(false)
      }
    },
    [
      invite,
      toast,
      intl,
      onClose,
      setSubmitting,
      setExtraErrors,
      toErrorSchema,
    ],
  )

  return (
    <JsonForm<InviteFormData>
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
        label={intl.formatMessage(messages.inviteSubmit)}
        submittingLabel={intl.formatMessage(messages.inviteSending)}
        onCancel={onClose}
      />
    </JsonForm>
  )
}

export interface InviteUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete?: (open: boolean) => void
  refetchQueries: RefetchTarget[]
}

export function InviteUserDialog({
  open,
  onOpenChange,
  onOpenChangeComplete,
  refetchQueries,
}: InviteUserDialogProps) {
  const intl = useIntl()
  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const title = intl.formatMessage(messages.inviteTitle)

  return (
    <FormDialog
      open={open}
      onClose={close}
      onOpenChangeComplete={onOpenChangeComplete}
      label={title}
    >
      <InviteUserForm
        title={title}
        onClose={close}
        refetchQueries={refetchQueries}
      />
    </FormDialog>
  )
}
