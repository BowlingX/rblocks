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
  /** Names the changed documents from the publish's own page and symbol events. */
  publishId: string | null
  /** Document to show first; the first changed document otherwise. */
  documentId: string | null
}

export interface AuditDetailDialogProps {
  subject: AuditDetailSubject | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** What a publish changed: its summary and a per-document diff of the published content. */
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
          publishId={subject.publishId}
          documentId={subject.documentId}
        />
      ) : null}
    </Dialog.LazyWindow>
  )
}
