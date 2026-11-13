'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { FormattedMessage, type IntlShape, useIntl } from 'react-intl'

import { authErrorCode } from '#app/auth/auth-error-messages.js'
import { useAuthClient } from '#app/auth/client.jsx'
import { passkeyErrorMessage } from '#app/auth/passkey-error-message.js'
import { withFreshSession } from '#app/auth/reauth/with-fresh-session.js'
import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import { Dialog } from '#ui/dialog'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { framelessPanels } from '#ui/panel'
import { useToast } from '#ui/toast'

import { messages } from './passkey-wizard.lang.js'

function createPasskeyNameDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'passkeyName',
    props: field.object({
      name: field
        .string({
          label: intl.formatMessage(messages.nameLabel),
          placeholder: intl.formatMessage(messages.namePlaceholder),
          description: intl.formatMessage(messages.nameDescription),
        })
        .optional(),
    }),
  })
}

type PasskeyNameFormData = PropsOf<
  ReturnType<typeof createPasskeyNameDefinition>
>

const INITIAL_DATA: PasskeyNameFormData = { name: undefined }

type PasskeyStep =
  | { id: 'name' }
  | { id: 'registering' }
  | { id: 'error'; message: string; variant: 'warning' | 'destructive' }

function registrationError(
  intl: IntlShape,
  code: string | undefined,
): Omit<Extract<PasskeyStep, { id: 'error' }>, 'id'> {
  if (code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED') {
    return {
      message: intl.formatMessage(messages.alreadyRegistered),
      variant: 'warning',
    }
  }
  return passkeyErrorMessage(intl, code, messages.createFailed)
}

interface PasskeyWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded?: () => void
  /** Registers with this invitation token instead of the session and signs the invited user in */
  invitation?: string
}

type PasskeyWizardStepsProps = Omit<PasskeyWizardProps, 'open'>

function usePasskeyWizard({
  onOpenChange,
  onAdded,
  invitation,
}: PasskeyWizardStepsProps) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const toast = useToast()
  const [step, setStep] = useState<PasskeyStep>({ id: 'name' })
  const form = useJsonFormState(INITIAL_DATA)
  const close = useCallback(() => onOpenChange(false), [onOpenChange])

  const register = useCallback(
    async (name: string | undefined) => {
      setStep({ id: 'registering' })
      const result = await withFreshSession(() =>
        authClient.passkey.addPasskey({
          name: name?.trim() || undefined,
          context: invitation,
          createSession: Boolean(invitation),
        }),
      )
      if (result?.error) {
        setStep({
          id: 'error',
          ...registrationError(intl, authErrorCode(result)),
        })
        return
      }
      toast.add({
        title: intl.formatMessage(messages.passkeyAdded),
        type: 'success',
      })
      onAdded?.()
      close()
    },
    [authClient, close, intl, invitation, onAdded, toast],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<PasskeyNameFormData>) =>
      register(event.formData?.name),
    [register],
  )

  const backToName = useCallback(() => setStep({ id: 'name' }), [])
  return { step, form, close, handleSubmit, backToName }
}

function PasskeyWizardSteps(props: PasskeyWizardStepsProps) {
  const intl = useIntl()
  const passkeyNameSchemaProps = useFormSchemaProps(createPasskeyNameDefinition)
  const { step, form, close, handleSubmit, backToName } =
    usePasskeyWizard(props)
  const title = intl.formatMessage(messages.addPasskey)

  return (
    <>
      {step.id === 'name' && (
        <JsonForm<PasskeyNameFormData>
          key={form.formKey}
          title={title}
          aria-label={title}
          schema={passkeyNameSchemaProps.jsonSchema}
          uiSchema={passkeyNameSchemaProps.uiSchema}
          validator={passkeyNameSchemaProps.validator}
          formData={form.formData}
          onChange={form.handleChange}
          onSubmit={handleSubmit}
        >
          <FormActions
            label={intl.formatMessage(messages.continueLabel)}
            panel
            onCancel={close}
          />
        </JsonForm>
      )}
      {step.id !== 'name' && <Dialog.Header title={title} />}
      {step.id === 'registering' && (
        <Dialog.Body>
          <Dialog.Loading>
            <FormattedMessage defaultMessage="Follow your browser’s prompt to create the passkey…" />
          </Dialog.Loading>
        </Dialog.Body>
      )}
      {step.id === 'error' && (
        <Dialog.StepFailure
          variant={step.variant}
          onRetry={backToName}
          onCancel={close}
        >
          {step.message}
        </Dialog.StepFailure>
      )}
    </>
  )
}

export function PasskeyWizard({ open, ...props }: PasskeyWizardProps) {
  const intl = useIntl()
  const title = intl.formatMessage(messages.addPasskey)

  return (
    <Dialog.Root open={open} onOpenChange={props.onOpenChange}>
      <Dialog.Window size="sm" aria-label={title} className={framelessPanels}>
        <PasskeyWizardSteps {...props} />
      </Dialog.Window>
    </Dialog.Root>
  )
}
