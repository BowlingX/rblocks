'use client'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import { messages } from './reauth-dialog.lang.js'

export function ReauthLoadingStep() {
  const intl = useIntl()
  return (
    <>
      <Dialog.Header title={intl.formatMessage(messages.title)} />
      <Dialog.Body>
        <Dialog.Loading />
      </Dialog.Body>
    </>
  )
}
