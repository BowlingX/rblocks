'use client'

import { useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { EmptyState } from '#ui/empty-state'
import { LazyFallback } from '#ui/surface'

import type { DiffLayout, PublishDetail } from './publish-detail-types.js'

import { AuditPublishDetailQuery } from '../operations.js'
import { messages } from './audit.lang.js'
import styles from './audit.module.css'
import { DocumentDiff } from './document-diff.js'
import { DetailToolbar } from './publish-detail-toolbar.js'
import { usePublishedDocumentNames } from './use-published-document-names.js'

export interface AuditDetailDialogContentProps {
  auditId: string
  publishId: string | null
  documentId: string | null
}

interface PublishDiffProps {
  detail: PublishDetail
  names: ReadonlyMap<string, string>
  documentId: string | null
}

function PublishDiff({ detail, names, documentId }: PublishDiffProps) {
  const intl = useIntl()
  const [chosen, setChosen] = useState<string | null>(null)
  const [layout, setLayout] = useState<DiffLayout>('split')
  const diffs = detail.contentDiffsList
  const current =
    diffs.find((diff) => diff.documentId === (chosen ?? documentId)) ??
    diffs[0] ??
    null
  return (
    <>
      <DetailToolbar
        detail={detail}
        names={names}
        documentId={current?.documentId ?? null}
        onDocumentChange={setChosen}
        layout={layout}
        onLayoutChange={setLayout}
      />
      <div className={styles['diffs']}>
        {current ? (
          <DocumentDiff
            key={current.documentId}
            diff={current}
            layout={layout}
          />
        ) : (
          <EmptyState title={intl.formatMessage(messages.detailNoDiffs)} />
        )}
      </div>
    </>
  )
}

export function AuditDetailDialogContent({
  auditId,
  publishId,
  documentId,
}: AuditDetailDialogContentProps) {
  const intl = useIntl()
  const { data, loading } = useQuery(AuditPublishDetailQuery, {
    variables: { auditId },
  })
  const names = usePublishedDocumentNames(publishId)
  const detail = data?.auditPublishDetail ?? null

  if (loading && !detail) return <LazyFallback />
  if (!detail) {
    return <EmptyState title={intl.formatMessage(messages.detailUnavailable)} />
  }
  return <PublishDiff detail={detail} names={names} documentId={documentId} />
}
