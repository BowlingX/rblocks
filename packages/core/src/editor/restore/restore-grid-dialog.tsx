'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'

import { messages } from './restore-grid-dialog.lang.js'

interface RestoreGridDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  windowClassName?: string
  /** Optional content rendered in the body above the grid (e.g. an alert). */
  beforeGrid?: ReactNode
  /** The grid (wrapped in its row-action context provider). */
  children: ReactNode
}

export function RestoreGridDialog({
  open,
  onOpenChange,
  title,
  windowClassName,
  beforeGrid,
  children,
}: RestoreGridDialogProps) {
  const intl = useIntl()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Window className={windowClassName}>
        <Dialog.Header title={title} />
        <Dialog.Body>
          {beforeGrid}
          {children}
        </Dialog.Body>
        <Dialog.Footer>
          <Dialog.Close
            render={
              <Button variant="ghost">
                {intl.formatMessage(messages.close)}
              </Button>
            }
          />
        </Dialog.Footer>
      </Dialog.Window>
    </Dialog.Root>
  )
}
