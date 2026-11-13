'use client'

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import { useAuthClient } from '#app/auth/client.jsx'
import { withFreshSession } from '#app/auth/reauth/with-fresh-session.js'

export interface TotpSetupData {
  totpURI: string
  backupCodes: string[]
}

export type TwoFactorStep =
  | { id: 'loading' }
  | { id: 'password' }
  | { id: 'starting' }
  | ({ id: 'scan' } & TotpSetupData)
  | ({ id: 'verify' } & TotpSetupData)
  | { id: 'done'; backupCodes: string[] }
  | { id: 'error' }

const PASSWORD_STEP: TwoFactorStep = { id: 'password' }

const toVerify = (current: TwoFactorStep): TwoFactorStep =>
  current.id === 'scan' ? { ...current, id: 'verify' } : current
const toScan = (current: TwoFactorStep): TwoFactorStep =>
  current.id === 'verify' ? { ...current, id: 'scan' } : current
const toDone = (current: TwoFactorStep): TwoFactorStep =>
  current.id === 'verify'
    ? { id: 'done', backupCodes: current.backupCodes }
    : current

/**
 * Drives the enrolment steps. An account with no credential row is asked for no
 * password, so a fresh session is the proof instead and setup starts on its own.
 */
export function useTotpEnrollment(withPassword: boolean | null) {
  const authClient = useAuthClient()
  const [step, setStep] = useState<TwoFactorStep>({ id: 'loading' })
  const started = useRef(false)

  const enrolled = useCallback((data: TotpSetupData) => {
    setStep({ id: 'scan', ...data })
  }, [])

  const startWithoutPassword = useCallback(async () => {
    setStep({ id: 'starting' })
    const result = await withFreshSession(() =>
      authClient.twoFactor.enable({ method: 'totp' }),
    )
    const data = result.data
    startTransition(() => {
      if (result.error || data?.method !== 'totp') {
        setStep({ id: 'error' })
        return
      }
      enrolled({ totpURI: data.totpURI, backupCodes: data.backupCodes })
    })
  }, [authClient, enrolled])

  useEffect(() => {
    if (withPassword !== false || started.current) return
    started.current = true
    void startWithoutPassword()
  }, [startWithoutPassword, withPassword])

  const retry = useCallback(() => {
    void startWithoutPassword()
  }, [startWithoutPassword])

  const goToVerify = useCallback(() => setStep(toVerify), [])
  const goToScan = useCallback(() => setStep(toScan), [])
  const finish = useCallback(() => setStep(toDone), [])

  return {
    step: step.id === 'loading' && withPassword ? PASSWORD_STEP : step,
    enrolled,
    retry,
    goToVerify,
    goToScan,
    finish,
  }
}
