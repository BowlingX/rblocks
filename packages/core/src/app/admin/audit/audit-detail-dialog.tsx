'use client'

import { lazy } from 'react'

import { useIntl } from 'react-intl'

import { diffDialogBodyClassName } from '#cms/content-diff'
import { Dialog } from '#ui/dialog'

import { messages } from './audit.lang.js'

const AuditDetailDialogContent = lazy(() =>
  import('#app/admin/audit/audit-detail-dialog-content.jsx').then((m) => ({
    default: m.AuditDetailDialogContent,
  })),
)

export interface AuditDetailSubject {
  auditId: string
  /** The variant, document or collection item whose change to show first; the first change otherwise. */
  focusId: string | null
}

export interface AuditDetailDialogProps {
  subject: AuditDetailSubject | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** What a publish changed: its summary, contributors and a diff per variant or item it took live or offline. */
export function AuditDetailDialog({
  subject,
  open,
  onOpenChange,
}: AuditDetailDialogProps) {
  const intl = useIntl()
  return (
    <Dialog.LazyWindow
      open={open && subject !== null}
      onOpenChange={onOpenChange}
      title={intl.formatMessage(messages.detailTitle)}
      size="xl"
      bodyClassName={diffDialogBodyClassName}
    >
      {subject ? (
        <AuditDetailDialogContent
          key={subject.auditId}
          auditId={subject.auditId}
          focusId={subject.focusId}
        />
      ) : null}
    </Dialog.LazyWindow>
  )
}
