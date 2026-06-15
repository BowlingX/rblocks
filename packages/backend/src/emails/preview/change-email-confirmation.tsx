import type { ChangeEmailConfirmationProps } from '../registry.js'

import { ChangeEmailConfirmation } from '../templates/change-email-confirmation.js'
import { PreviewIntl } from './preview-intl.js'

export default function ChangeEmailConfirmationPreview(
  props: ChangeEmailConfirmationProps,
) {
  return (
    <PreviewIntl>
      <ChangeEmailConfirmation {...props} />
    </PreviewIntl>
  )
}

ChangeEmailConfirmationPreview.PreviewProps = {
  userName: 'Ada Lovelace',
  newEmail: 'ada.lovelace@blocks.test',
  url: 'https://app.blocks.test/change-email?token=preview-token',
} satisfies ChangeEmailConfirmationProps
