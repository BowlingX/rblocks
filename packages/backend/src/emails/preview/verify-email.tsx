import type { VerifyEmailProps } from '../registry.js'

import { VerifyEmail } from '../templates/verify-email.js'
import { PreviewIntl } from './preview-intl.js'

export default function VerifyEmailPreview(props: VerifyEmailProps) {
  return (
    <PreviewIntl>
      <VerifyEmail {...props} />
    </PreviewIntl>
  )
}

VerifyEmailPreview.PreviewProps = {
  userName: 'Ada Lovelace',
  url: 'https://app.blocks.test/verify-email?token=preview-token',
} satisfies VerifyEmailProps
