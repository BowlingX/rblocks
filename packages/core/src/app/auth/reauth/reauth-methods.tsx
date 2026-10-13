'use client'

import { type ComponentProps, useCallback, useState } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { Dialog } from '#ui/dialog'

import { ReauthActionStep } from './reauth-action-step.js'
import { ReauthActiveMethod } from './reauth-active-method.js'
import { ReauthLoadingStep } from './reauth-loading-step.js'
import { ReauthMethodPicker } from './reauth-method-picker.js'
import { messages } from './reauth-methods.lang.js'
import { ReauthNotice } from './reauth-notice.js'
import { useReauthMethods } from './use-reauth-methods.js'
import { useReauthProof } from './use-reauth-proof.js'

interface ReauthMethodsProps {
  /** Reports an in-flight proof so the dialog refuses to close and orphan a popup */
  onBusyChange: (busy: boolean) => void
  onConfirmed: () => void
  onCancel: () => void
}

interface SignInAgainStepProps {
  title: MessageDescriptor
  description: MessageDescriptor
  /** Signs out as well when omitted */
  onCancel?: () => void
}

function SignInAgainStep({
  title,
  description,
  onCancel,
}: SignInAgainStepProps) {
  const intl = useIntl()
  const authClient = useAuthClient()

  // Reload rather than settle: settling would let the blocked action report its own
  // failure to someone who has just deliberately signed out.
  const signOutAndRestart = useCallback(() => {
    const run = async () => {
      await authClient.signOut()
      window.location.reload()
    }
    void run()
  }, [authClient])

  return (
    <ReauthActionStep
      title={intl.formatMessage(title)}
      description={intl.formatMessage(description)}
      actionLabel={intl.formatMessage(messages.signInAgain)}
      onRun={signOutAndRestart}
      onCancel={onCancel ?? signOutAndRestart}
    />
  )
}

function ReauthStep(
  props: Pick<
    ComponentProps<typeof ReauthActiveMethod>,
    'proof' | 'onConfirmed' | 'onCancel'
  >,
) {
  const { proof, onCancel } = props
  const intl = useIntl()
  const { state, reload: retryLoad } = useReauthMethods()
  const [selected, setSelected] = useState<string | null>(null)
  const [choosing, setChoosing] = useState(false)
  const { clearError } = proof

  const chooseAnother = useCallback(() => {
    clearError()
    setChoosing(true)
  }, [clearError])

  const pick = useCallback((key: string) => {
    setSelected(key)
    setChoosing(false)
  }, [])

  if (state.status === 'loading') return <ReauthLoadingStep />
  if (state.status === 'failed') {
    return (
      <>
        <Dialog.Header title={intl.formatMessage(messages.loadFailedTitle)} />
        <Dialog.StepFailure onRetry={retryLoad} onCancel={onCancel}>
          {intl.formatMessage(messages.loadFailedDescription)}
        </Dialog.StepFailure>
      </>
    )
  }
  const { methods } = state
  if (methods.length === 0) {
    return (
      <SignInAgainStep
        title={messages.unavailableTitle}
        description={messages.unavailableDescription}
        onCancel={onCancel}
      />
    )
  }
  if (choosing) {
    return (
      <ReauthMethodPicker methods={methods} onPick={pick} onCancel={onCancel} />
    )
  }
  return (
    <ReauthActiveMethod
      {...props}
      methods={methods}
      selected={selected}
      onSecondary={chooseAnother}
    />
  )
}

/** Confirms the signed-in user's identity with whichever proof their account actually has. */
export function ReauthMethods({ onBusyChange, ...props }: ReauthMethodsProps) {
  const proof = useReauthProof(props.onConfirmed, onBusyChange)

  // The ceremony already replaced the session cookie, so there is no exit that
  // leaves the original account signed in; both actions have to start over.
  if (proof.wrongAccount) {
    return (
      <SignInAgainStep
        title={messages.wrongAccountTitle}
        description={messages.wrongAccountDescription}
      />
    )
  }
  return (
    <>
      <ReauthNotice />
      <ReauthStep {...props} proof={proof} />
    </>
  )
}
