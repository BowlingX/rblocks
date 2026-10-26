'use client'

import { type ReactNode, useCallback, useState } from 'react'

import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { backdrop } from '#ui/shared/backdrop.js'
import { Spinner } from '#ui/spinner'
import {
  surfaceBody,
  surfaceFooter,
  surfaceHeader,
  surfaceTitle,
} from '#ui/surface'
import { usePortalContainer } from '#ui/theme'

import { messages } from './dialog-confirm.lang.js'
import { PopupSurface } from './dialog-popup-surface.js'
import { popup } from './dialog-popup-variants.js'
import styles from './styles.module.css'

export interface ConfirmProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Fires once the open or close transition finished; clear the subject here so the popup keeps its content while closing. */
  onOpenChangeComplete?: (open: boolean) => void
  /** False leaves focus to a dialog that opens after this one closes, instead of returning it to the trigger. */
  finalFocus?: boolean
  title: ReactNode
  description?: ReactNode
  confirmLabel?: ReactNode
  /** `destructive` renders the confirm button in the danger style. */
  variant?: 'default' | 'destructive'
  /** Disables both buttons while the confirmed action runs; the dialog stays open until it settles. */
  onConfirm: () => void | Promise<void>
  /** Disables the confirm button behind a spinner, e.g. while the impact of the action is still loading. */
  confirmLoading?: boolean
  /** Rendered between header and body, usually a `Dialog.Banner`. */
  banner?: ReactNode
  /** Extra body content below the description. */
  children?: ReactNode
  /** `wide` fits a grid: the body gets the grid height of `Dialog.GridWindow`. */
  size?: 'sm' | 'wide'
}

interface ConfirmFooterProps {
  pending: boolean
  confirmLoading?: boolean
  confirmLabel?: ReactNode
  variant: NonNullable<ConfirmProps['variant']>
  onConfirm: () => void
}

function ConfirmFooter({
  pending,
  confirmLoading,
  confirmLabel,
  variant,
  onConfirm,
}: ConfirmFooterProps) {
  const intl = useIntl()
  return (
    <div className={surfaceFooter()}>
      <AlertDialog.Close disabled={pending} render={<Button variant="ghost" />}>
        {intl.formatMessage(messages.cancel)}
      </AlertDialog.Close>
      <Button
        variant={variant === 'destructive' ? 'danger' : 'primary'}
        disabled={pending || confirmLoading}
        startIcon={
          confirmLoading ? <Spinner tone="current" aria-hidden /> : undefined
        }
        aria-busy={confirmLoading || undefined}
        onClick={onConfirm}
      >
        {confirmLabel ?? intl.formatMessage(messages.confirm)}
      </Button>
    </div>
  )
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
  finalFocus,
  title,
  description,
  confirmLabel,
  variant = 'default',
  onConfirm,
  confirmLoading,
  banner,
  children,
  size = 'sm',
}: ConfirmProps) {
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
        <AlertDialog.Backdrop forceRender className={backdrop()} />
        <AlertDialog.Popup className={popup({ size })} finalFocus={finalFocus}>
          <PopupSurface>
            <div className={styles['headerWrapper']}>
              <div className={surfaceHeader()}>
                <AlertDialog.Title className={surfaceTitle()}>
                  {title}
                </AlertDialog.Title>
              </div>
            </div>
            {banner}
            <div
              className={surfaceBody({
                gap: 'sm',
                className: size === 'wide' && styles['gridBody'],
              })}
            >
              {description ? (
                <AlertDialog.Description className={styles['description']}>
                  {description}
                </AlertDialog.Description>
              ) : null}
              {children}
            </div>
            <ConfirmFooter
              pending={pending}
              confirmLoading={confirmLoading}
              confirmLabel={confirmLabel}
              variant={variant}
              onConfirm={handleConfirm}
            />
          </PopupSurface>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
