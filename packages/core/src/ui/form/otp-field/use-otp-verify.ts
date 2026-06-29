'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import { messages } from './use-otp-verify.lang.js'

/**
 * Verification state for an `OtpInput`: tracks the error message, an attempt
 * counter (use as `key` on the input so failed attempts clear and refocus it),
 * and a busy flag. `verify` resolves with an error message or `null` on
 * success.
 */
export function useOtpVerify(verify: (code: string) => Promise<string | null>) {
  const intl = useIntl()
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [verifying, setVerifying] = useState(false)

  const onComplete = useCallback(
    (code: string) => {
      const run = async () => {
        if (verifying) return
        setVerifying(true)
        setError(null)
        try {
          const message = await verify(code)
          setError(message)
          if (message) setAttempt((current) => current + 1)
        } catch {
          setError(intl.formatMessage(messages.genericError))
          setAttempt((current) => current + 1)
        } finally {
          setVerifying(false)
        }
      }
      void run()
    },
    [intl, verify, verifying],
  )

  const reset = useCallback(() => {
    setError(null)
    setAttempt(0)
    setVerifying(false)
  }, [])

  return { error, attempt, verifying, onComplete, reset }
}
