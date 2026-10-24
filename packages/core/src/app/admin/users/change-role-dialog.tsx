'use client'

import { useCallback, useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type IntlShape, useIntl } from 'react-intl'

import type { ManagedUserRowFragment, UserRole } from '#gql/graphql.js'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import {
  type FormDialogFrameProps,
  SubjectFormDialog,
  type SubjectFormProps,
} from '#ui/form/form-dialog'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'

import { roleField, userName, userRowId } from './user-status.js'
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

type RoleSubmit = (
  user: ManagedUserRowFragment,
  role: UserRole,
) => Promise<void>

interface ChangeRoleFormProps extends SubjectFormProps<ManagedUserRowFragment> {
  onSubmit: RoleSubmit
}

function ChangeRoleForm({
  subject: user,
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
  onSubmit: RoleSubmit
}

export function ChangeRoleDialog({
  user,
  onSubmit,
  ...frame
}: ChangeRoleDialogProps) {
  return (
    <SubjectFormDialog
      {...frame}
      subject={user}
      title={messages.changeRoleTitle}
      name={userName}
      subjectKey={userRowId}
    >
      {(form) => <ChangeRoleForm {...form} onSubmit={onSubmit} />}
    </SubjectFormDialog>
  )
}
