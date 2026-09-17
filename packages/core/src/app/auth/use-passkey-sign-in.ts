'use client'

import { useCallback, useEffect, useRef } from 'react'

import { defineMessages, useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { useToast } from '#ui/toast'

import { authErrorCode } from './auth-error-messages.js'
import { passkeyErrorMessage } from './passkey-error-message.js'
import { isPasskeyCancelled } from './passkey-errors.js'

const messages = defineMessages({
  passkeyFailed: {
    defaultMessage: 'Passkey sign-in failed. Please try again.',
  },
})

async function conditionalMediationAvailable() {
  if (!window.PublicKeyCredential) return false
  try {
    return (
      (await PublicKeyCredential.isConditionalMediationAvailable?.()) ?? false
    )
  } catch {
    return false
  }
}

/**
 * Passkey sign-in for the login screen: offers the browser's passkey autofill
 * once and returns the handler for an explicit button, or `undefined` while
 * passkeys are off. A failure other than a cancelled prompt shows a toast.
 */
export function usePasskeySignIn(enabled: boolean) {
  const intl = useIntl()
  const toast = useToast()
  const authClient = useAuthClient()
  const autoFillStarted = useRef(false)

  const signIn = useCallback(
    async (options?: { autoFill: boolean }) => {
      const result = await authClient.signIn.passkey(options)
      const code = authErrorCode(result)
      if (!result?.error || isPasskeyCancelled(code)) return
      toast.add({
        title: passkeyErrorMessage(intl, code, messages.passkeyFailed).message,
        type: 'error',
      })
    },
    [authClient, intl, toast],
  )

  useEffect(() => {
    if (!enabled || autoFillStarted.current) return
    autoFillStarted.current = true
    const startAutoFill = async () => {
      if (await conditionalMediationAvailable()) {
        await signIn({ autoFill: true })
      }
    }
    void startAutoFill()
  }, [enabled, signIn])

  const onPasskeySignIn = useCallback(() => {
    void signIn()
  }, [signIn])

  return enabled ? onPasskeySignIn : undefined
}
