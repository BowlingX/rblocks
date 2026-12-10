'use client'

import { useIntl } from 'react-intl'

import { Badge } from '#ui/badge'

import { messages } from './restore-deleted-dialog.lang.js'

/** Marks a trashed entry that stays live until its deletion is published. */
export function LiveBadge() {
  const intl = useIntl()
  return (
    <Badge variant="info" shape="pill">
      {intl.formatMessage(messages.liveUntilPublished)}
    </Badge>
  )
}
