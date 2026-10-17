'use client'

import { useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { AuditPublishChangeDiffQuery as AuditPublishChangeDiffQueryData } from '#gql/graphql.js'

import {
  DiffDialogFrame,
  type DiffLayout,
  DiffState,
  DocumentDiff,
  ItemDiff,
} from '#cms/content-diff'
import { Dialog } from '#ui/dialog'
import { EmptyState } from '#ui/empty-state'

import type { PublishDetail } from './publish-detail-types.js'

import {
  AuditPublishChangeDiffQuery,
  AuditPublishDetailQuery,
} from '../operations.js'
import { messages } from './audit.lang.js'
import {
  ContributorAvatars,
  DetailToolbar,
  SummaryPopover,
} from './publish-detail-toolbar.js'
import { changesOf } from './use-change-search.js'

export interface AuditDetailDialogContentProps {
  auditId: string
  focusId: string | null
}

type ChangeVersions = NonNullable<
  AuditPublishChangeDiffQueryData['auditPublishChange']
>

const isRecorded = (versions: ChangeVersions) =>
  Boolean(versions.afterDocumentHistory ?? versions.afterItemHistory)

function ChangeDiff({ rowId, layout }: { rowId: string; layout: DiffLayout }) {
  const { data, loading } = useQuery(AuditPublishChangeDiffQuery, {
    variables: { rowId },
  })
  const versions = data?.auditPublishChange
  if (!versions || !isRecorded(versions)) return <DiffState loading={loading} />
  return versions.afterItemHistory ? (
    <ItemDiff
      before={versions.beforeItemHistory?.data}
      after={versions.afterItemHistory.data}
      layout={layout}
    />
  ) : (
    <DocumentDiff
      before={versions.beforeDocumentHistory}
      after={versions.afterDocumentHistory}
      layout={layout}
    />
  )
}

const firstChange = (detail: PublishDetail) =>
  changesOf([...detail.focused.nodes, ...detail.changes.nodes])[0] ?? null

function PublishChanges({
  auditId,
  detail,
}: {
  auditId: string
  detail: PublishDetail
}) {
  const intl = useIntl()
  const [initial] = useState(() => firstChange(detail))
  const [selected, setSelected] = useState(initial?.rowId ?? null)
  const [layout, setLayout] = useState<DiffLayout>('split')
  return (
    <DiffDialogFrame
      toolbarLabel={intl.formatMessage(messages.detailToolbar)}
      toolbar={
        <DetailToolbar
          auditId={auditId}
          count={detail.changes.totalCount}
          initial={initial}
          selected={selected}
          onSelect={setSelected}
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
      {selected ? (
        <ChangeDiff key={selected} rowId={selected} layout={layout} />
      ) : (
        <EmptyState title={intl.formatMessage(messages.detailNoDiffs)} />
      )}
    </DiffDialogFrame>
  )
}

export function AuditDetailDialogContent({
  auditId,
  focusId,
}: AuditDetailDialogContentProps) {
  const intl = useIntl()
  const { data, loading } = useQuery(AuditPublishDetailQuery, {
    variables: { auditId, focusId },
  })
  const detail = data?.auditPublishDetail ?? null

  if (loading && !detail) return <Dialog.Loading />
  if (!detail) {
    return <EmptyState title={intl.formatMessage(messages.detailUnavailable)} />
  }
  return <PublishChanges auditId={auditId} detail={detail} />
}
