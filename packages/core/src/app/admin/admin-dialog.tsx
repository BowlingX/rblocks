'use client'

import type { ComponentProps } from 'react'
import { lazy } from 'react'

import { useIntl } from 'react-intl'

import { Dialog } from '#ui/dialog'

import { messages } from './admin-dialog.lang.js'
import styles from './admin-dialog.module.css'

const AdminDialogContent = lazy(() =>
  import('#app/admin/admin-dialog-content.jsx').then((m) => ({
    default: m.AdminDialogContent,
  })),
)

export interface AdminDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Focus target when the dialog closes; defaults to the previously focused element. */
  finalFocus?: ComponentProps<typeof Dialog.LazyWindow>['finalFocus']
}

/**
 * Modal administration area: users and invitations, identity providers,
 * OAuth clients and login settings. Content loads on first open.
 */
export function AdminDialog({
  open,
  onOpenChange,
  finalFocus,
}: AdminDialogProps) {
  const intl = useIntl()
  return (
    <Dialog.LazyWindow
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.title)}
      size="xl"
      bodyClassName={styles['body']}
      finalFocus={finalFocus}
    >
      <AdminDialogContent />
    </Dialog.LazyWindow>
  )
}
