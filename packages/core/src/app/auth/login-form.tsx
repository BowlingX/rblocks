'use client'

import { useCallback } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { cx } from 'cva'
import { type IntlShape, FormattedMessage, useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { framelessPanels, Panel } from '#ui/panel'

import type { PublicProvider } from './sso/use-public-login-options.js'

import { messages } from './login-form.lang.js'
import { ProviderSignInButtons } from './sso/provider-sign-in-buttons.js'
import { messages as ssoMessages } from './sso/sso.lang.js'
import ssoStyles from './sso/styles.module.css'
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

interface ProviderSignInProps {
  /** Enabled identity providers, rendered as "Continue with …" buttons */
  providers?: readonly PublicProvider[]
  onProviderSignIn?: (providerId: string) => void
}

interface LoginFormProps extends ProviderSignInProps {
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

interface ProviderBlockProps extends ProviderSignInProps {
  submitting: boolean
  /** Separates the providers from a credentials form above them */
  labelled?: boolean
}

function ProviderSignIn({
  providers,
  onProviderSignIn,
  submitting,
  labelled = false,
}: ProviderBlockProps) {
  const intl = useIntl()
  const hasProviders = Boolean(providers?.length && onProviderSignIn)
  if (!hasProviders) return null
  return (
    <div
      className={cx(
        ssoStyles['providerList'],
        labelled && ssoStyles['providers'],
      )}
    >
      <ProviderSignInButtons
        providers={providers!}
        disabled={submitting}
        label={labelled ? intl.formatMessage(ssoMessages.orContinueWith) : null}
        onSignIn={onProviderSignIn!}
      />
    </div>
  )
}

function PasskeyButton({ onPasskeySignIn }: { onPasskeySignIn: () => void }) {
  return (
    <Button type="button" variant="ghost" onClick={onPasskeySignIn}>
      <FormattedMessage defaultMessage="Sign in with passkey" />
    </Button>
  )
}

function ProviderOnlyLogin({
  onPasskeySignIn,
  ...providerProps
}: ProviderBlockProps & { onPasskeySignIn?: () => void }) {
  const intl = useIntl()
  const noMethods = !providerProps.providers?.length && !onPasskeySignIn
  return (
    <Panel.Root className={styles['card']}>
      <Panel.Header title={intl.formatMessage(messages.loginTitle)} />
      <Panel.Body className={styles['fields']}>
        <ProviderSignIn {...providerProps} />
        {noMethods ? (
          <Alert variant="info">
            {intl.formatMessage(ssoMessages.noSignInMethods)}
          </Alert>
        ) : null}
      </Panel.Body>
      {onPasskeySignIn ? (
        <Panel.Footer>
          <PasskeyButton onPasskeySignIn={onPasskeySignIn} />
        </Panel.Footer>
      ) : null}
    </Panel.Root>
  )
}

export const LoginForm = ({
  submitting = false,
  extraErrors,
  onValuesChange,
  onFormSubmit,
  onPasskeySignIn,
  onForgotPassword,
  passwordSignIn = true,
  providers,
  onProviderSignIn,
}: LoginFormProps) => {
  const intl = useIntl()
  const loginSchemaProps = useFormSchemaProps(createLoginDefinition)
  const { formData, handleChange } = useJsonFormState(
    INITIAL_DATA,
    onValuesChange,
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<LoginFormValues>) => {
      if (!event.formData) return
      return onFormSubmit(event.formData)
    },
    [onFormSubmit],
  )

  if (!passwordSignIn) {
    return (
      <ProviderOnlyLogin
        submitting={submitting}
        onPasskeySignIn={onPasskeySignIn}
        providers={providers}
        onProviderSignIn={onProviderSignIn}
      />
    )
  }

  const form = (
    <JsonForm<LoginFormValues>
      title={intl.formatMessage(messages.loginTitle)}
      aria-label={intl.formatMessage(messages.loginTitle)}
      className={cx(styles['card'], framelessPanels)}
      schema={loginSchemaProps.jsonSchema}
      uiSchema={loginSchemaProps.uiSchema}
      validator={loginSchemaProps.validator}
      formData={formData}
      liveValidate={false}
      extraErrors={extraErrors}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <ProviderSignIn
        providers={providers}
        onProviderSignIn={onProviderSignIn}
        submitting={submitting}
        labelled
      />
      <Panel.Footer>
        {onPasskeySignIn && <PasskeyButton onPasskeySignIn={onPasskeySignIn} />}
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

  if (!onForgotPassword) return form

  return (
    <div className={styles['screenStack']}>
      {form}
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
