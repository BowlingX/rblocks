'use client'

import { useCallback, useState } from 'react'

import type { AuditEventRowFragment } from '#gql/graphql.js'

import layout from '../admin-layout.module.css'
import {
  AuditDetailDialog,
  type AuditDetailSubject,
} from './audit-detail-dialog.js'
import { documentIdOf, publishIdOf, variantIdOf } from './audit-event-format.js'
import { AuditFilters } from './audit-filters.js'
import { AuditGrid } from './audit-grid.js'
import { type AuditActorPreset, useAuditEvents } from './use-audit-events.js'

export interface AuditSectionProps {
  /** Starts the timeline filtered to this actor. */
  preset?: AuditActorPreset | null
}

export function AuditSection({ preset }: AuditSectionProps) {
  const list = useAuditEvents(preset)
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

  return (
    <div className={layout['section']}>
      <AuditFilters
        filters={list.filters}
        onChange={list.updateFilters}
        preset={preset}
      />
      <AuditGrid
        events={list.events}
        loading={list.loading}
        loadingMore={list.loadingMore}
        totalCount={list.totalCount}
        hasNextPage={list.hasNextPage}
        onLoadMore={list.loadMore}
        refresh={list.refresh}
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
