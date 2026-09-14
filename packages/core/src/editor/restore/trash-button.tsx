'use client'

import { useCallback, useState } from 'react'

import { Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { TreeKind } from '#gql/graphql.js'

import { IconButton } from '#ui/icon-button'

import { RestoreDeletedDialog } from './restore-deleted-dialog.js'
import { messages } from './trash-button.lang.js'

interface TrashButtonProps {
  /** Trees whose deleted items the dialog lists. */
  trees: TreeKind[]
}

export function TrashButton({ trees }: TrashButtonProps) {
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
      <RestoreDeletedDialog open={open} onOpenChange={setOpen} trees={trees} />
    </>
  )
}
