'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { IntlShape } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { newPasswordField } from '#app/auth/new-password-field.js'
import { withFreshSession } from '#app/auth/reauth/with-fresh-session.js'
import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import { JsonForm, fieldErrorSchema } from '#ui/form/json-form'

import { messages } from './set-password-form.lang.js'
import styles from './set-password-form.module.css'
import { useAccountForm } from './use-account-form.js'

function createSetPasswordDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'setPassword',
    props: field.object({
      newPassword: newPasswordField(intl, { labelPosition: 'top' }),
    }),
  })
}

type SetPasswordFormData = PropsOf<
  ReturnType<typeof createSetPasswordDefinition>
>

const INITIAL_DATA: SetPasswordFormData = { newPassword: '' }

/** Adds a first password to an account that signs in through an identity provider. */
export function SetPasswordForm() {
  const authClient = useAuthClient()
  const {
    intl,
    resolveAuthError,
    toast,
    extraErrors,
    submitting,
    submit,
    formData,
    handleChange,
    reset,
    formKey,
  } = useAccountForm(INITIAL_DATA)
  const schemaProps = useFormSchemaProps(createSetPasswordDefinition)

  const handleSubmit = useCallback(
    (event: IChangeEvent<SetPasswordFormData>) => {
      const newPassword = event.formData?.newPassword
      if (!newPassword) return
      return submit(
        () =>
          withFreshSession(() =>
            authClient.setAccountPassword({ newPassword }),
          ),
        {
          onSuccess: () => {
            reset()
            toast.add({
              title: intl.formatMessage(messages.passwordSet),
              type: 'success',
            })
          },
          toErrorSchema: (error) =>
            fieldErrorSchema(
              resolveAuthError(error, messages.setFailed),
              'newPassword',
            ),
        },
      )
    },
    [authClient, intl, reset, resolveAuthError, submit, toast],
  )

  return (
    <div className={styles['noticeForm']}>
      <Alert variant="info">{intl.formatMessage(messages.notice)}</Alert>
      <JsonForm<SetPasswordFormData>
        key={formKey}
        plain
        title={intl.formatMessage(messages.setPassword)}
        aria-label={intl.formatMessage(messages.setPassword)}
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
          label={intl.formatMessage(messages.setPassword)}
          submittingLabel={intl.formatMessage(messages.setting)}
        />
      </JsonForm>
    </div>
  )
}
