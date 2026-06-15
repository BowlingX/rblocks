'use client'

import { useCallback, useMemo, useState } from 'react'

import { ChevronLeft } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import { BackupCodeForm } from './backup-code-form.js'
import { TotpCodeForm } from './totp-code-form.js'
import { messages } from './two-factor-login-form.lang.js'

export interface TwoFactorLoginFormProps {
  /** Verifies a TOTP code; resolves with an error message or `null` on success */
  onVerifyTotp: (code: string, trustDevice: boolean) => Promise<string | null>
  /** Verifies a backup code; resolves with an error message or `null` on success */
  onVerifyBackupCode: (
    code: string,
    trustDevice: boolean,
  ) => Promise<string | null>
  /** Returns to the credentials step */
  onBack: () => void
}

export const TwoFactorLoginForm = ({
  onVerifyTotp,
  onVerifyBackupCode,
  onBack,
}: TwoFactorLoginFormProps) => {
  const intl = useIntl()
  const [mode, setMode] = useState<'totp' | 'backup'>('totp')
  const [trustDevice, setTrustDevice] = useState(false)

  const useBackupCode = useCallback(() => setMode('backup'), [])
  const useAuthenticator = useCallback(() => setMode('totp'), [])

  const backButton = useMemo(
    () => (
      <IconButton
        variant="ghost"
        size="sm"
        aria-label={intl.formatMessage(messages.backToLogin)}
        onClick={onBack}
      >
        <ChevronLeft />
      </IconButton>
    ),
    [intl, onBack],
  )

  return mode === 'backup' ? (
    <BackupCodeForm
      trustDevice={trustDevice}
      onTrustDeviceChange={setTrustDevice}
      onVerify={onVerifyBackupCode}
      onUseAuthenticator={useAuthenticator}
      titlePrefix={backButton}
    />
  ) : (
    <TotpCodeForm
      trustDevice={trustDevice}
      onTrustDeviceChange={setTrustDevice}
      onVerify={onVerifyTotp}
      onUseBackupCode={useBackupCode}
      titlePrefix={backButton}
    />
  )
}
