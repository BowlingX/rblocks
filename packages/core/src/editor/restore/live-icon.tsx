'use client'

import { useMemo } from 'react'

import { FileClock, FolderClock } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Tooltip } from '#ui/tooltip'

import { messages } from './restore-deleted-dialog.lang.js'
import styles from './restore-deleted-dialog.module.css'

/** Marks a trashed entry that stays live until its deletion is published; its tooltip says why it cannot be deleted permanently yet. */
export function LiveIcon({ folder }: { folder: boolean }) {
  const intl = useIntl()
  const triggerProps = useMemo(
    () => ({
      'aria-label': intl.formatMessage(messages.liveUntilPublished),
      className: styles['liveIcon'],
    }),
    [intl],
  )
  return (
    <Tooltip
      trigger={folder ? <FolderClock size={16} /> : <FileClock size={16} />}
      triggerProps={triggerProps}
    >
      {intl.formatMessage(messages.liveHint)}
    </Tooltip>
  )
}
