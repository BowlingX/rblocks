'use client'

import { useCallback, useState } from 'react'

import { useIntl } from 'react-intl'

import type { AuditEventRowFragment } from '#gql/graphql.js'

import { Text } from '#ui/text'

import layout from '../admin-layout.module.css'
import {
  AuditDetailDialog,
  type AuditDetailSubject,
} from './audit-detail-dialog.js'
import { documentIdOf, publishIdOf, variantIdOf } from './audit-event-format.js'
import { AuditFilters } from './audit-filters.js'
import { AuditGrid } from './audit-grid.js'
import { messages } from './audit.lang.js'
import styles from './audit.module.css'
import { useAuditEvents } from './use-audit-events.js'

export function AuditSection() {
  const intl = useIntl()
  const list = useAuditEvents()
  const [subject, setSubject] = useState<AuditDetailSubject | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const showChanges = useCallback((event: AuditEventRowFragment) => {
    if (!event.auditId) return
    setSubject({
      auditId: event.auditId,
      publishId: publishIdOf(event),
      documentId: documentIdOf(event),
      variantId: variantIdOf(event),
    })
    setDetailOpen(true)
  }, [])

  const summary =
    list.loading && list.events.length === 0
      ? null
      : intl.formatMessage(messages.eventCount, { count: list.totalCount })

  return (
    <div className={layout['section']}>
      <div className={styles['row']}>
        <AuditFilters filters={list.filters} onChange={list.updateFilters} />
        {summary ? (
          <Text variant="secondary" size="sm" className={styles['summary']}>
            {summary}
          </Text>
        ) : null}
      </div>
      <AuditGrid
        events={list.events}
        loading={list.loading}
        loadingMore={list.loadingMore}
        hasNextPage={list.hasNextPage}
        onLoadMore={list.loadMore}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        onShowChanges={showChanges}
      />
      <AuditDetailDialog
        subject={subject}
        open={detailOpen}
        onOpenChange={setDetailOpen}
      />
    </div>
  )
}
