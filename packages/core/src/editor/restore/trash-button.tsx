'use client'

import { useCallback, useState } from 'react'

import { Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import { RestoreDeletedDialog } from './restore-deleted-dialog.js'
import { messages } from './trash-button.lang.js'

export function TrashButton() {
  const intl = useIntl()
  const [open, setOpen] = useState(false)
  const handleOpen = useCallback(() => setOpen(true), [])

  return (
    <>
      <IconButton
        variant="ghost"
        size="sm"
        aria-label={intl.formatMessage(messages.trash)}
        onClick={handleOpen}
      >
        <Trash2 size={16} />
      </IconButton>
      <RestoreDeletedDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
