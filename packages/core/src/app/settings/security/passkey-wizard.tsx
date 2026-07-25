'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { FormattedMessage, type IntlShape, useIntl } from 'react-intl'

import { authMessageFor } from '#app/auth/auth-error-messages.js'
import { useAuthClient } from '#app/auth/client.jsx'
import { isPasskeyCancelled } from '#app/auth/passkey-errors.js'
import { withFreshSession } from '#app/auth/reauth/with-fresh-session.js'
import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { FormActions } from '#app/ui/form-actions'
import { type PropsOf, defineComponent, field } from '#schema'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { framelessPanels } from '#ui/panel'
import { Spinner } from '#ui/spinner'
import { useToast } from '#ui/toast'

import styles from '../styles.module.css'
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
  if (isPasskeyCancelled(code)) {
    return {
      message: intl.formatMessage(messages.timedOutOrCancelled),
      variant: 'warning',
    }
  }
  const shared = authMessageFor(code)
  if (shared) {
    return { message: intl.formatMessage(shared), variant: 'warning' }
  }
  return {
    message: intl.formatMessage(messages.createFailed),
    variant: 'destructive',
  }
}

interface PasskeyWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded?: () => void
}

export function PasskeyWizard({
  open,
  onOpenChange,
  onAdded,
}: PasskeyWizardProps) {
  const intl = useIntl()
  const authClient = useAuthClient()
  const toast = useToast()
  const [step, setStep] = useState<PasskeyStep>({ id: 'name' })
  const { formData, handleChange, reset, formKey } =
    useJsonFormState(INITIAL_DATA)
  const passkeyNameSchemaProps = useFormSchemaProps(createPasskeyNameDefinition)

  useIsoLayoutEffect(() => {
    if (!open) return
    setStep({ id: 'name' })
    reset()
  }, [open, reset])

  const close = useCallback(() => {
    onOpenChange(false)
  }, [onOpenChange])

  const register = useCallback(
    async (name: string | undefined) => {
      setStep({ id: 'registering' })
      const result = await withFreshSession(() =>
        authClient.passkey.addPasskey({ name: name?.trim() || undefined }),
      )
      if (result?.error) {
        const { code } = result.error as { code?: string }
        setStep({ id: 'error', ...registrationError(intl, code) })
        return
      }
      toast.add({
        title: intl.formatMessage(messages.passkeyAdded),
        type: 'success',
      })
      onAdded?.()
      close()
    },
    [authClient, close, intl, onAdded, toast],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<PasskeyNameFormData>) =>
      register(event.formData?.name),
    [register],
  )

  const backToName = useCallback(() => setStep({ id: 'name' }), [])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Window
        size="sm"
        aria-label={intl.formatMessage(messages.addPasskey)}
        className={framelessPanels}
      >
        {step.id === 'name' && (
          <JsonForm<PasskeyNameFormData>
            key={formKey}
            title={intl.formatMessage(messages.addPasskey)}
            aria-label={intl.formatMessage(messages.addPasskey)}
            schema={passkeyNameSchemaProps.jsonSchema}
            uiSchema={passkeyNameSchemaProps.uiSchema}
            validator={passkeyNameSchemaProps.validator}
            formData={formData}
            onChange={handleChange}
            onSubmit={handleSubmit}
          >
            <FormActions
              label={intl.formatMessage(messages.continueLabel)}
              panel
              onCancel={close}
            />
          </JsonForm>
        )}
        {step.id === 'registering' && (
          <>
            <Dialog.Header title={intl.formatMessage(messages.addPasskey)} />
            <Dialog.Body>
              <div className={styles['wizardSpinner']}>
                <Spinner />
                <p className={styles['emptyText']}>
                  <FormattedMessage defaultMessage="Follow your browser’s prompt to create the passkey…" />
                </p>
              </div>
            </Dialog.Body>
          </>
        )}
        {step.id === 'error' && (
          <>
            <Dialog.Header title={intl.formatMessage(messages.addPasskey)} />
            <Dialog.Body>
              <Alert variant={step.variant}>{step.message}</Alert>
            </Dialog.Body>
            <Dialog.Footer>
              <Button type="button" variant="ghost" size="sm" onClick={close}>
                <FormattedMessage defaultMessage="Cancel" />
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={backToName}
              >
                <FormattedMessage defaultMessage="Try again" />
              </Button>
            </Dialog.Footer>
          </>
        )}
      </Dialog.Window>
    </Dialog.Root>
  )
}
