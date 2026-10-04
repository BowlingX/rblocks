'use client'

import { useCallback, useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import type { ManagedUserRowFragment, UserRole } from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import { FormDialog, type FormDialogFrameProps } from '#ui/form/form-dialog'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'

import { roleField } from './user-status.js'
import { messages } from './users.lang.js'

function createRoleDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'changeRole',
    props: field.object({
      role: roleField(intl),
    }),
  })
}

type RoleFormData = PropsOf<ReturnType<typeof createRoleDefinition>>

interface ChangeRoleFormProps {
  user: ManagedUserRowFragment
  title: string
  onClose: () => void
  onSubmit: (user: ManagedUserRowFragment, role: UserRole) => Promise<void>
}

function ChangeRoleForm({
  user,
  title,
  onClose,
  onSubmit,
}: ChangeRoleFormProps) {
  const intl = useIntl()
  const schemaProps = useFormSchemaProps(createRoleDefinition)
  const initial = useMemo<RoleFormData>(
    () => ({ role: user.role ?? 'user' }),
    [user],
  )
  const { formData, handleChange, formKey } = useJsonFormState(initial)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = useCallback(
    async (event: IChangeEvent<RoleFormData>) => {
      if (!event.formData) return
      setSubmitting(true)
      try {
        await onSubmit(user, event.formData.role)
        onClose()
      } finally {
        setSubmitting(false)
      }
    },
    [user, onSubmit, onClose],
  )

  return (
    <JsonForm<RoleFormData>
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
        label={intl.formatMessage(messages.changeRoleSubmit)}
        onCancel={onClose}
      />
    </JsonForm>
  )
}

export interface ChangeRoleDialogProps extends FormDialogFrameProps {
  user: ManagedUserRowFragment | null
  onSubmit: (user: ManagedUserRowFragment, role: UserRole) => Promise<void>
}

export function ChangeRoleDialog({
  user,
  onSubmit,
  ...frame
}: ChangeRoleDialogProps) {
  const intl = useIntl()
  const title = intl.formatMessage(messages.changeRoleTitle, {
    name: user?.name ?? '',
  })

  return (
    <FormDialog {...frame} label={title}>
      {user ? (
        <ChangeRoleForm
          key={user.rowId}
          user={user}
          title={title}
          onClose={frame.onClose}
          onSubmit={onSubmit}
        />
      ) : null}
    </FormDialog>
  )
}
