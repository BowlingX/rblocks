'use client'

import { useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import {
  DiffDialogFrame,
  type DiffLayout,
  DocumentDiff,
} from '#cms/content-diff'
import { EmptyState } from '#ui/empty-state'
import { LazyFallback } from '#ui/surface'

import type { PublishDetail } from './publish-detail-types.js'

import { AuditPublishDetailQuery } from '../operations.js'
import { messages } from './audit.lang.js'
import {
  ContributorAvatars,
  DetailToolbar,
  SummaryPopover,
} from './publish-detail-toolbar.js'
import { usePublishedDocumentNames } from './use-published-document-names.js'

export interface AuditDetailDialogContentProps {
  auditId: string
  publishId: string | null
  documentId: string | null
  variantId: string | null
}

interface PublishDiffProps {
  detail: PublishDetail
  names: ReadonlyMap<string, string>
  documentId: string | null
  variantId: string | null
}

function PublishDiff({
  detail,
  names,
  documentId,
  variantId,
}: PublishDiffProps) {
  const intl = useIntl()
  const [chosen, setChosen] = useState<string | null>(null)
  const [layout, setLayout] = useState<DiffLayout>('split')
  const diffs = detail.contentDiffsList
  const current =
    diffs.find((diff) => diff.variantId === (chosen ?? variantId)) ??
    diffs.find((diff) => diff.documentId === documentId) ??
    diffs[0] ??
    null
  return (
    <DiffDialogFrame
      toolbarLabel={intl.formatMessage(messages.detailToolbar)}
      toolbar={
        <DetailToolbar
          detail={detail}
          names={names}
          selected={current?.variantId ?? null}
          onSelect={setChosen}
          layout={layout}
          onLayoutChange={setLayout}
        />
      }
      toolbarEnd={
        <>
          <ContributorAvatars detail={detail} />
          <SummaryPopover detail={detail} />
        </>
      }
    >
      {current ? (
        <DocumentDiff key={current.variantId} diff={current} layout={layout} />
      ) : (
        <EmptyState title={intl.formatMessage(messages.detailNoDiffs)} />
      )}
    </DiffDialogFrame>
  )
}

export function AuditDetailDialogContent({
  auditId,
  publishId,
  documentId,
  variantId,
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
  return (
    <PublishDiff
      detail={detail}
      names={names}
      documentId={documentId}
      variantId={variantId}
    />
  )
}
