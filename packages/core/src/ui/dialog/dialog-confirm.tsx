'use client'

import { type ReactNode, useCallback, useState } from 'react'

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import {
  surfaceBody,
  surfaceFooter,
  surfaceHeader,
  surfaceTitle,
} from '#ui/surface'
import { usePortalContainer } from '#ui/theme'

import { messages } from './dialog-confirm.lang.js'
import styles from './styles.module.css'

export interface ConfirmProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Fires once the open or close transition finished; clear the subject here so the popup keeps its content while closing. */
  onOpenChangeComplete?: (open: boolean) => void
  title: ReactNode
  description?: ReactNode
  confirmLabel?: ReactNode
  /** `destructive` renders the confirm button in the danger style. */
  variant?: 'default' | 'destructive'
  /** Disables both buttons while the confirmed action runs; the dialog stays open until it settles. */
  onConfirm: () => void | Promise<void>
}

/**
 * Modal confirmation built on Base UI's alert dialog: it never closes on an
 * outside click, so a destructive action is only ever confirmed or cancelled
 * explicitly.
 */
export function Confirm({
  open,
  onOpenChange,
  onOpenChangeComplete,
  title,
  description,
  confirmLabel,
  variant = 'default',
  onConfirm,
}: ConfirmProps) {
  const intl = useIntl()
  const container = usePortalContainer()
  const [pending, setPending] = useState(false)

  const handleConfirm = useCallback(async () => {
    setPending(true)
    try {
      await onConfirm()
    } finally {
      setPending(false)
    }
  }, [onConfirm])
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!pending) onOpenChange(next)
    },
    [pending, onOpenChange],
  )

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <AlertDialog.Portal container={container}>
        <AlertDialog.Backdrop forceRender className={styles['backdrop']} />
        <AlertDialog.Popup className={cx(styles['popup'], styles['sm'])}>
          <div className={styles['content']}>
            <div className={styles['headerWrapper']}>
              <div className={surfaceHeader()}>
                <AlertDialog.Title className={surfaceTitle()}>
                  {title}
                </AlertDialog.Title>
              </div>
            </div>
            <div className={surfaceBody({ gap: 'sm' })}>
              {description ? (
                <AlertDialog.Description className={styles['description']}>
                  {description}
                </AlertDialog.Description>
              ) : null}
            </div>
            <div className={surfaceFooter()}>
              <AlertDialog.Close
                disabled={pending}
                render={<Button variant="ghost" />}
              >
                {intl.formatMessage(messages.cancel)}
              </AlertDialog.Close>
              <Button
                variant={variant === 'destructive' ? 'danger' : 'primary'}
                disabled={pending}
                onClick={handleConfirm}
              >
                {confirmLabel ?? intl.formatMessage(messages.confirm)}
              </Button>
            </div>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
