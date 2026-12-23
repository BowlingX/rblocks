'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { cx } from 'cva'
import { type IntlShape, FormattedMessage, useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { Button } from '#ui/button'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { framelessPanels, Panel } from '#ui/panel'

import { messages } from './login-form.lang.js'
import { SignInMethodsCard } from './sign-in-methods-card.js'
import {
  ProviderSignIn,
  type ProviderSignInProps,
} from './sso/provider-sign-in-buttons.js'
import styles from './styles.module.css'

const createLoginDefinition = (intl: IntlShape) =>
  defineComponent({
    type: 'login',
    props: field.object({
      email: field.email({
        label: intl.formatMessage(messages.emailLabel),
        autocomplete: 'username webauthn',
      }),
      password: field
        .password({
          label: intl.formatMessage(messages.passwordLabel),
          autocomplete: 'current-password webauthn',
        })
        .min(1, { message: intl.formatMessage(messages.passwordRequired) }),
      rememberMe: field.boolean({
        label: intl.formatMessage(messages.rememberMeLabel),
      }),
    }),
  })

export type LoginFormValues = PropsOf<ReturnType<typeof createLoginDefinition>>

const INITIAL_DATA: LoginFormValues = {
  email: '',
  password: '',
  rememberMe: true,
}

interface LoginFormProps extends ProviderSignInProps {
  /** Prefills the email field. */
  email?: string | undefined
  submitting?: boolean
  extraErrors?: ErrorSchema<unknown>
  /** Fires on any value change, e.g. to clear server-side errors */
  onValuesChange?: () => void
  onFormSubmit: (values: LoginFormValues) => void | Promise<unknown>
  /** When provided, renders a "Sign in with passkey" button that triggers this callback */
  onPasskeySignIn?: () => void
  /** When provided, renders a "Forgot password?" button that triggers this callback */
  onForgotPassword?: () => void
  /** Off hides the credentials form; only providers and passkeys remain */
  passwordSignIn?: boolean
}

interface PasskeyButtonProps {
  onPasskeySignIn: () => void
  className?: string
}

function PasskeyButton({ onPasskeySignIn, className }: PasskeyButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      className={className}
      onClick={onPasskeySignIn}
    >
      <FormattedMessage defaultMessage="Sign in with passkey" />
    </Button>
  )
}

function ProviderOnlyLogin({
  onPasskeySignIn,
  submitting = false,
  ...section
}: LoginFormProps) {
  const intl = useIntl()
  return (
    <SignInMethodsCard
      title={intl.formatMessage(messages.loginTitle)}
      footer={
        onPasskeySignIn ? (
          <PasskeyButton onPasskeySignIn={onPasskeySignIn} />
        ) : null
      }
      submitting={submitting}
      {...section}
    />
  )
}

function CredentialsForm({
  email = '',
  submitting = false,
  extraErrors,
  onValuesChange,
  onFormSubmit,
  onPasskeySignIn,
  ...providerSignIn
}: LoginFormProps) {
  const intl = useIntl()
  const loginSchemaProps = useFormSchemaProps(createLoginDefinition)
  const [initialData] = useState(() => ({ ...INITIAL_DATA, email }))
  const { formData, handleChange } = useJsonFormState(
    initialData,
    onValuesChange,
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<LoginFormValues>) => {
      if (!event.formData) return
      return onFormSubmit(event.formData)
    },
    [onFormSubmit],
  )

  return (
    <JsonForm<LoginFormValues>
      title={intl.formatMessage(messages.loginTitle)}
      aria-label={intl.formatMessage(messages.loginTitle)}
      className={cx(styles['card'], framelessPanels)}
      schema={loginSchemaProps.jsonSchema}
      uiSchema={loginSchemaProps.uiSchema}
      validator={loginSchemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <ProviderSignIn {...providerSignIn} submitting={submitting} labelled />
      <Panel.Footer>
        {onPasskeySignIn && (
          <PasskeyButton
            onPasskeySignIn={onPasskeySignIn}
            className={styles['leadingAction']}
          />
        )}
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? (
            <FormattedMessage defaultMessage="Signing in…" />
          ) : (
            <FormattedMessage defaultMessage="Login" />
          )}
        </Button>
      </Panel.Footer>
    </JsonForm>
  )
}

export const LoginForm = ({
  passwordSignIn = true,
  onForgotPassword,
  ...props
}: LoginFormProps) => {
  if (!passwordSignIn) return <ProviderOnlyLogin {...props} />
  if (!onForgotPassword) return <CredentialsForm {...props} />

  return (
    <div className={styles['screenStack']}>
      <CredentialsForm {...props} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={styles['belowCardAction']}
        onClick={onForgotPassword}
      >
        <FormattedMessage defaultMessage="Forgot password?" />
      </Button>
    </div>
  )
}
