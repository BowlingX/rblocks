'use client'

import { useCallback, useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { useAuthErrorMessage } from '#app/auth/use-auth-error-message.js'
import { useAuthForm } from '#app/auth/use-auth-form.js'
import { defaultRichTextElements } from '#app/intl/rich-text.jsx'
import { FormActions } from '#app/ui/form-actions'
import { Alert } from '#ui/alert'
import {
  JsonForm,
  fieldErrorSchema,
  useJsonFormState,
} from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import { messages } from './change-email-form.lang.js'
import styles from './change-email-form.module.css'
import {
  type ChangeEmailFormData,
  useChangeEmailSchemaProps,
} from './change-email-schema.js'

const INITIAL_DATA: ChangeEmailFormData = { currentEmail: '', newEmail: '' }

interface PendingChange {
  newEmail: string
  /** better-auth confirms via the current address only for verified accounts */
  confirmViaCurrentEmail: boolean
}

export function ChangeEmailForm() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const resolveAuthError = useAuthErrorMessage()
  const { data: session } = useSession()
  const toast = useToast()
  const [pending, setPending] = useState<PendingChange | null>(null)
  const { extraErrors, submitting, clearExtraErrors, submit } = useAuthForm()
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    INITIAL_DATA,
    clearExtraErrors,
  )
  const schemaProps = useChangeEmailSchemaProps()

  const currentEmail = session?.user.email
  const emailVerified = Boolean(session?.user.emailVerified)
  const shownData = useMemo(
    () => ({ ...formData, currentEmail: currentEmail ?? '' }),
    [formData, currentEmail],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<ChangeEmailFormData>) => {
      const newEmail = (event.formData?.newEmail ?? '').trim()
      if (!newEmail) return
      const callbackURL = authCallbackUrl()
      return submit(() => authClient.changeEmail({ newEmail, callbackURL }), {
        onSuccess: () => {
          reset()
          setPending({ newEmail, confirmViaCurrentEmail: emailVerified })
          toast.add({
            title: intl.formatMessage(
              emailVerified
                ? messages.confirmationEmailSent
                : messages.verificationEmailSent,
            ),
            type: 'success',
          })
        },
        toErrorSchema: (error) =>
          fieldErrorSchema(
            resolveAuthError(error, messages.requestFailed),
            'newEmail',
          ),
      })
    },
    [authClient, emailVerified, intl, reset, resolveAuthError, submit, toast],
  )

  return (
    <JsonForm<ChangeEmailFormData>
      key={`${formKey}:${currentEmail}`}
      plain
      title={intl.formatMessage(messages.changeEmail)}
      aria-label={intl.formatMessage(messages.changeEmail)}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={shownData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      {pending && (
        <Alert variant="success" className={styles['formAlert']}>
          {pending.confirmViaCurrentEmail
            ? intl.formatMessage(messages.confirmationLinkSent, {
                currentEmail,
                newEmail: pending.newEmail,
                strong: defaultRichTextElements.strong,
              })
            : intl.formatMessage(messages.verificationLinkSent, {
                newEmail: pending.newEmail,
                strong: defaultRichTextElements.strong,
              })}
        </Alert>
      )}
      <FormActions
        submitting={submitting}
        label={intl.formatMessage(messages.changeEmail)}
        submittingLabel={intl.formatMessage(messages.sending)}
      />
    </JsonForm>
  )
}
