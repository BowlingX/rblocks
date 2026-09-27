'use client'

import { useIntl } from 'react-intl'

import { Alert } from '#ui/alert'
import { Dialog } from '#ui/dialog'

import { messages } from './reauth-dialog.lang.js'

export function ReauthNotice() {
  const intl = useIntl()
  return (
    <Dialog.Above>
      <Alert variant="info">{intl.formatMessage(messages.notice)}</Alert>
    </Dialog.Above>
  )
}
