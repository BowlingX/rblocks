import type { ResetPasswordProps } from '../registry.js'

import { ResetPassword } from '../templates/reset-password.js'
import { PreviewIntl } from './preview-intl.js'

export default function ResetPasswordPreview(props: ResetPasswordProps) {
  return (
    <PreviewIntl>
      <ResetPassword {...props} />
    </PreviewIntl>
  )
}

ResetPasswordPreview.PreviewProps = {
  userName: 'Ada Lovelace',
  url: 'https://app.blocks.test/reset-password?token=preview-token',
} satisfies ResetPasswordProps
