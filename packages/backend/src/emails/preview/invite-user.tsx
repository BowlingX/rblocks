import type { InviteUserProps } from '../registry.js'

import { InviteUser } from '../templates/invite-user.js'
import { PreviewIntl } from './preview-intl.js'

export default function InviteUserPreview(props: InviteUserProps) {
  return (
    <PreviewIntl>
      <InviteUser {...props} />
    </PreviewIntl>
  )
}

InviteUserPreview.PreviewProps = {
  userName: 'Ada Lovelace',
  appName: 'Blocks',
  url: 'https://app.blocks.test/api/auth/reset-password/preview-token',
  mode: 'password',
  expiresInDays: 7,
} satisfies InviteUserProps
