'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import type { ManagedUserRowFragment } from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'

import type { BanInput } from './use-user-actions.js'

import { FormDialog } from '../form-dialog.js'
import { messages } from './users.lang.js'

function createBanDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'banUser',
    props: field.object({
      reason: field
        .string({
          label: intl.formatMessage(messages.banReasonLabel),
          description: intl.formatMessage(messages.banReasonDescription),
        })
        .optional(),
      expiresAt: field
        .datetime({
          label: intl.formatMessage(messages.banExpiresLabel),
          description: intl.formatMessage(messages.banExpiresDescription),
        })
        .optional(),
    }),
  })
}

type BanFormData = PropsOf<ReturnType<typeof createBanDefinition>>

const INITIAL: BanFormData = { reason: undefined, expiresAt: undefined }

interface BanUserFormProps {
  user: ManagedUserRowFragment
  title: string
  onClose: () => void
  onSubmit: (user: ManagedUserRowFragment, input: BanInput) => Promise<void>
}

function BanUserForm({ user, title, onClose, onSubmit }: BanUserFormProps) {
  const intl = useIntl()
  const schemaProps = useFormSchemaProps(createBanDefinition)
  const { formData, handleChange, formKey } = useJsonFormState(INITIAL)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = useCallback(
    async (event: IChangeEvent<BanFormData>) => {
      setSubmitting(true)
      try {
        await onSubmit(user, {
          reason: event.formData?.reason || null,
          expiresAt: event.formData?.expiresAt || null,
        })
        onClose()
      } finally {
        setSubmitting(false)
      }
    },
    [user, onSubmit, onClose],
  )

  return (
    <JsonForm<BanFormData>
      key={formKey}
      title={title}
      aria-label={title}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <FormActions
        panel
        submitting={submitting}
        submitVariant="danger"
        label={intl.formatMessage(messages.banSubmit)}
        onCancel={onClose}
      />
    </JsonForm>
  )
}

export interface BanUserDialogProps {
  open: boolean
  user: ManagedUserRowFragment | null
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete?: (open: boolean) => void
  onSubmit: (user: ManagedUserRowFragment, input: BanInput) => Promise<void>
}

export function BanUserDialog({
  open,
  user,
  onOpenChange,
  onOpenChangeComplete,
  onSubmit,
}: BanUserDialogProps) {
  const intl = useIntl()
  const close = useCallback(() => onOpenChange(false), [onOpenChange])
  const title = intl.formatMessage(messages.banTitle, {
    name: user?.name ?? '',
  })

  return (
    <FormDialog
      open={open}
      onClose={close}
      onOpenChangeComplete={onOpenChangeComplete}
      label={title}
    >
      {user ? (
        <BanUserForm
          key={user.rowId}
          user={user}
          title={title}
          onClose={close}
          onSubmit={onSubmit}
        />
      ) : null}
    </FormDialog>
  )
}
