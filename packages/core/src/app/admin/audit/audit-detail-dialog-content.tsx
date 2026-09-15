'use client'

import { useCallback, useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { AuditPublishDetailQuery as DetailData } from '#gql/graphql.js'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFragment } from '#gql/fragment-masking.js'
import { DiffView } from '#ui/diff-view'
import { EmptyState } from '#ui/empty-state'
import { Select } from '#ui/form/select'
import { LazyFallback } from '#ui/surface'
import { Text } from '#ui/text'

import { BadgeList } from '../badge-list.js'
import {
  AdminAuditEventsQuery,
  AuditEventRowFragment,
  AuditPublishDetailQuery,
} from '../operations.js'
import { documentIdOf } from './audit-event-format.js'
import { messages } from './audit.lang.js'
import styles from './audit.module.css'

export interface AuditDetailDialogContentProps {
  auditId: string
  publishId: string | null
  documentId: string | null
}

type Detail = NonNullable<DetailData['auditPublishDetail']>
type ContentDiff = Detail['contentDiffsList'][number]
type DiffLayout = 'split' | 'unified'

const PUBLISHED_EVENTS_LIMIT = 200

/** Document names as recorded by the publish's own page and symbol events. */
function usePublishedDocumentNames(publishId: string | null) {
  const { data } = useQuery(AdminAuditEventsQuery, {
    variables: {
      publishId,
      action: 'published',
      first: PUBLISHED_EVENTS_LIMIT,
    },
    skip: publishId === null,
  })
  const events = useFragment(
    AuditEventRowFragment,
    useCompactNodes(data?.auditEvents?.nodes),
  )
  return useMemo(() => {
    const names = new Map<string, string>()
    for (const event of events) {
      const documentId = documentIdOf(event)
      if (documentId && event.name) names.set(documentId, event.name)
    }
    return names
  }, [events])
}

function stringify(value: unknown) {
  return value == null ? '' : JSON.stringify(value, null, 2)
}

function DocumentDiff({
  diff,
  layout,
}: {
  diff: ContentDiff
  layout: DiffLayout
}) {
  const intl = useIntl()
  const sections = useMemo(
    () => [
      {
        key: 'content',
        title: messages.detailContent,
        before: stringify(diff.before),
        after: stringify(diff.after),
      },
      {
        key: 'metadata',
        title: messages.detailMetadata,
        before: stringify(diff.beforeMetadata),
        after: stringify(diff.afterMetadata),
      },
    ],
    [diff],
  )
  return (
    <>
      {sections.map((section) => (
        <section key={section.key} className={styles['detail']}>
          <Text variant="heading3">{intl.formatMessage(section.title)}</Text>
          {section.before === section.after ? (
            <Text variant="secondary" size="sm">
              {intl.formatMessage(messages.detailUnchanged)}
            </Text>
          ) : (
            <DiffView
              before={section.before}
              after={section.after}
              name={`${section.key}.json`}
              layout={layout}
              className={styles['diff']}
            />
          )}
        </section>
      ))}
    </>
  )
}

function Summary({ detail }: { detail: Detail }) {
  const intl = useIntl()
  const changes = detail.treeChangesDetail
  const contributors = (detail.contributorProfiles.nodes ?? []).flatMap(
    (profile) => (profile?.name ? [profile.name] : []),
  )
  return (
    <div className={styles['detail']}>
      <Text variant="body">
        {detail.comment || intl.formatMessage(messages.detailNoComment)}
      </Text>
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.detailCounts, {
          applied: detail.appliedCount,
          failed: detail.failedCount,
          skipped: detail.skippedCount,
          total: detail.opCount,
        })}
      </Text>
      {changes ? (
        <Text variant="secondary" size="sm">
          {intl.formatMessage(messages.detailTreeChanges, {
            added: changes.add.length,
            moved: changes.move.length,
            renamed: changes.renameSlug.length,
            updated: changes.updateMetadata.length,
            deleted: changes.delete.length,
          })}
        </Text>
      ) : null}
      {contributors.length > 0 ? <BadgeList values={contributors} /> : null}
    </div>
  )
}

interface PublishDetailProps {
  detail: Detail
  names: ReadonlyMap<string, string>
  documentId: string | null
}

function PublishDetail({ detail, names, documentId }: PublishDetailProps) {
  const intl = useIntl()
  const [chosen, setChosen] = useState<string | null>(null)
  const [layout, setLayout] = useState<DiffLayout>('split')
  const diffs = detail.contentDiffsList
  const documentOptions = useMemo(
    () =>
      diffs.map((diff) => ({
        value: diff.documentId,
        label:
          names.get(diff.documentId) ?? intl.formatMessage(messages.untitled),
        description: diff.documentId,
      })),
    [diffs, names, intl],
  )
  const layoutOptions = useMemo(
    () => [
      {
        value: 'split' as const,
        label: intl.formatMessage(messages.layoutSplit),
      },
      {
        value: 'unified' as const,
        label: intl.formatMessage(messages.layoutUnified),
      },
    ],
    [intl],
  )
  const chooseLayout = useCallback(
    (value: DiffLayout | null) => setLayout(value ?? 'split'),
    [],
  )
  const labels = useMemo(
    () => ({
      document: { 'aria-label': intl.formatMessage(messages.detailDocument) },
      layout: { 'aria-label': intl.formatMessage(messages.detailLayout) },
    }),
    [intl],
  )
  const current =
    diffs.find((diff) => diff.documentId === (chosen ?? documentId)) ??
    diffs[0] ??
    null

  if (!current) {
    return (
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.detailNoDiffs)}
      </Text>
    )
  }
  return (
    <>
      <div className={styles['row']}>
        <Select
          options={documentOptions}
          value={current.documentId}
          onValueChange={setChosen}
          triggerProps={labels.document}
          triggerWrapperClassName={styles['filter']}
        />
        <Select
          options={layoutOptions}
          value={layout}
          onValueChange={chooseLayout}
          triggerProps={labels.layout}
          triggerWrapperClassName={styles['filter']}
        />
      </div>
      <DocumentDiff key={current.documentId} diff={current} layout={layout} />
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
  return (
    <div className={styles['detail']}>
      <Summary detail={detail} />
      <PublishDetail detail={detail} names={names} documentId={documentId} />
    </div>
  )
}
