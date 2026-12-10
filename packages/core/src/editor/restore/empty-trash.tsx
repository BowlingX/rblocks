'use client'

import { useCallback } from 'react'

import { Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { useConfirmAction } from '#ui/dialog'

import { messages } from './restore-deleted-dialog.lang.js'
import { purgeConfirmCopy } from './restore-row-action.js'

const EMPTY_COPY = purgeConfirmCopy(
  messages.confirmEmptyTitle,
  messages.confirmEmptyDescription,
)

/** The confirmation before a trash is emptied: `request` opens it, `run` executes once confirmed. */
export function useEmptyTrashConfirm(run: () => Promise<void>) {
  const { request: show, dialog } = useConfirmAction<void>(EMPTY_COPY, run)
  const request = useCallback(() => show(), [show])
  return { request, dialog }
}

export function EmptyTrashButton({ onClick }: { onClick: () => void }) {
  const intl = useIntl()
  return (
    <Button size="sm" variant="ghost" startIcon={<Trash2 />} onClick={onClick}>
      {intl.formatMessage(messages.emptyTrash)}
    </Button>
  )
}
