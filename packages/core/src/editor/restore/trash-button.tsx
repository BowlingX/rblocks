'use client'

import { useCallback, useState } from 'react'

import { Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { TreeKind } from '#gql/graphql.js'

import { TooltipIconButton } from '#ui/icon-button'

import { RestoreDeletedDialog } from './restore-deleted-dialog.js'
import { messages } from './trash-button.lang.js'

interface TrashButtonProps {
  /** The tree whose deleted items the dialog lists. */
  tree: TreeKind
  /** Offers permanent deletes next to the restores. */
  canPurge: boolean
}

export function TrashButton({ tree, canPurge }: TrashButtonProps) {
  const intl = useIntl()
  const [open, setOpen] = useState(false)
  const handleOpen = useCallback(() => setOpen(true), [])

  return (
    <>
      <TooltipIconButton
        variant="ghost"
        size="sm"
        label={intl.formatMessage(messages.trash)}
        icon={<Trash2 size={16} />}
        onClick={handleOpen}
      />
      <RestoreDeletedDialog
        open={open}
        onOpenChange={setOpen}
        tree={tree}
        canPurge={canPurge}
      />
    </>
  )
}
