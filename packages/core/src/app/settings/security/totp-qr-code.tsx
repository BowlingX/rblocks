'use client'

import { Suspense, lazy } from 'react'

import { useIntl } from 'react-intl'

import { Spinner } from '#ui/spinner'

import { messages } from './totp-qr-code.lang.js'
import styles from './two-factor-steps.module.css'

const QRCode = lazy(() => import('react-qr-code'))

const QR_SIZE = 176

const PLACEHOLDER_SIZE = { inlineSize: QR_SIZE, blockSize: QR_SIZE }

interface TotpQrCodeProps {
  value: string
}

export function TotpQrCode({ value }: TotpQrCodeProps) {
  const intl = useIntl()
  return (
    <Suspense
      fallback={
        <div className={styles['qrPlaceholder']} style={PLACEHOLDER_SIZE}>
          <Spinner />
        </div>
      }
    >
      <QRCode
        value={value}
        size={QR_SIZE}
        aria-label={intl.formatMessage(messages.qrCodeLabel)}
      />
    </Suspense>
  )
}
