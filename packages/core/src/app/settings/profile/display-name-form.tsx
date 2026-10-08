'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useAuthClient } from '#app/auth/client.jsx'
import { FormActions } from '#app/ui/form-actions'
import { MAX_DISPLAY_NAME_LENGTH, ProfileUpdateError } from '#auth-actions'
import { JsonForm, fieldErrorSchema } from '#ui/form/json-form'

import { useAccountForm } from '../account/use-account-form.js'
import {
  type DisplayNameFormData,
  useDisplayNameSchemaProps,
} from './display-name-schema.js'
import { messages } from './profile.lang.js'

/** Edits the signed-in user's display name; remount it with `key` when the saved name changes. */
export function DisplayNameForm({ name }: { name: string }) {
  const authClient = useAuthClient()
  const initialData = useMemo(() => ({ name }), [name])
  const {
    intl,
    resolveAuthError,
    toast,
    extraErrors,
    submitting,
    submit,
    formData,
    handleChange,
  } = useAccountForm<DisplayNameFormData>(initialData)
  const schemaProps = useDisplayNameSchemaProps()

  const handleSubmit = useCallback(
    (event: IChangeEvent<DisplayNameFormData>) =>
      submit(
        () => authClient.updateUser({ name: event.formData?.name ?? '' }),
        {
          onSuccess: () =>
            toast.add({
              title: intl.formatMessage(messages.nameUpdated),
              type: 'success',
            }),
          toErrorSchema: (error) =>
            fieldErrorSchema(
              error.code === ProfileUpdateError.NameLength
                ? intl.formatMessage(messages.displayNameLength, {
                    max: MAX_DISPLAY_NAME_LENGTH,
                  })
                : resolveAuthError(error, messages.nameFailed),
              'name',
            ),
        },
      ),
    [authClient, intl, resolveAuthError, submit, toast],
  )

  return (
    <JsonForm<DisplayNameFormData>
      plain
      aria-label={intl.formatMessage(messages.displayName)}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <FormActions
        submitting={submitting}
        disabled={(formData.name ?? '').trim() === name}
        label={intl.formatMessage(messages.save)}
        submittingLabel={intl.formatMessage(messages.saving)}
      />
    </JsonForm>
  )
}
