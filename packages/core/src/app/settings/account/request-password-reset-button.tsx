'use client'

import { useCallback, useState } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import { authCallbackUrl } from '#app/auth/auth-callback-url.js'
import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { Button } from '#ui/button'
import { useToast } from '#ui/toast'

import { messages } from './request-password-reset-button.lang.js'

export function RequestPasswordResetButton() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const { data: session } = useSession()
  const toast = useToast()
  const [sending, setSending] = useState(false)

  const email = session?.user.email

  const handleClick = useCallback(async () => {
    if (!email) return
    setSending(true)
    try {
      const { error } = await authClient.requestPasswordReset({
        email,
        redirectTo: authCallbackUrl(),
      })
      if (error) {
        toast.add({
          title: intl.formatMessage(messages.requestFailed),
          type: 'error',
        })
        return
      }
      toast.add({
        title: intl.formatMessage(messages.resetLinkSent, { email }),
        type: 'success',
      })
    } catch {
      toast.add({
        title: intl.formatMessage(messages.requestFailed),
        type: 'error',
      })
    } finally {
      setSending(false)
    }
  }, [authClient, email, intl, toast])

  if (!email) return null

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={sending}
      onClick={handleClick}
    >
      <FormattedMessage defaultMessage="Forgot your current password? Email me a reset link." />
    </Button>
  )
}
