'use client'

import { Suspense, lazy } from 'react'

import { useIntl } from 'react-intl'

import { Spinner } from '#ui/spinner'

import { messages } from './totp-qr-code.lang.js'

const QRCode = lazy(() => import('react-qr-code'))

interface TotpQrCodeProps {
  value: string
}

export function TotpQrCode({ value }: TotpQrCodeProps) {
  const intl = useIntl()
  return (
    <Suspense fallback={<Spinner />}>
      <QRCode
        value={value}
        size={176}
        aria-label={intl.formatMessage(messages.qrCodeLabel)}
      />
    </Suspense>
  )
}
