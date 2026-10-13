'use client'

import { useCallback, useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { addDays } from 'date-fns'

import type {
  AuditEventAction,
  AuditEventSort,
  AuditTargetKind,
} from '#gql/graphql.js'
import type { SortingState } from '#ui/data-grid'

import { useQueryRefresh } from '#cms/apollo/use-query-refresh.js'
import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFetchMorePagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'
import { sortVariables } from '#ui/data-grid'
import { parseDateInput } from '#utils/format-datetime.js'

import {
  AdminAuditEventsCountQuery,
  AdminAuditEventsQuery,
  AuditEventRowFragment,
} from '../operations.js'
import { actionsForKind } from './audit-event-format.js'

const PAGE_SIZE = 50
const SORT_IDS: readonly AuditEventSort[] = [
  'occurred_at',
  'actor',
  'target_kind',
  'action',
]

export interface AuditFilters {
  actorUserId: string | null
  targetKind: AuditTargetKind | null
  action: AuditEventAction | null
  /** Calendar day in the viewer's timezone, `YYYY-MM-DD`. */
  from: string | null
  /** Calendar day in the viewer's timezone, `YYYY-MM-DD`, inclusive. */
  to: string | null
}

const EMPTY_FILTERS: AuditFilters = {
  actorUserId: null,
  targetKind: null,
  action: null,
  from: null,
  to: null,
}

function dayStart(day: string | null, plusDays = 0) {
  const date = day ? parseDateInput(day) : null
  return date ? addDays(date, plusDays).toISOString() : null
}

export interface AuditActorPreset {
  actorUserId: string
  actorLabel: string
}

export function useAuditEvents(preset?: AuditActorPreset | null) {
  const [filters, setFilters] = useState<AuditFilters>(() => ({
    ...EMPTY_FILTERS,
    actorUserId: preset?.actorUserId ?? null,
  }))
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'occurred_at', desc: true },
  ])

  const filterVariables = useMemo(
    () => ({
      actorUserId: filters.actorUserId,
      targetKind: filters.targetKind,
      action: filters.action,
      from: dayStart(filters.from),
      to: dayStart(filters.to, 1),
    }),
    [filters],
  )
  const variables = useMemo(
    () => ({
      ...filterVariables,
      ...sortVariables(sorting, SORT_IDS, 'occurred_at'),
      first: PAGE_SIZE,
    }),
    [filterVariables, sorting],
  )

  const eventsQuery = useQuery(AdminAuditEventsQuery, {
    variables,
    fetchPolicy: 'cache-and-network',
  })
  const { data, loading, fetchMore } = eventsQuery
  const countQuery = useQuery(AdminAuditEventsCountQuery, {
    variables: filterVariables,
    fetchPolicy: 'cache-and-network',
  })
  const count = countQuery.data
  const connection = data?.auditEvents
  const events = useFragment(
    AuditEventRowFragment,
    useCompactNodes(connection?.nodes),
  )

  const pagination = useFetchMorePagination(connection, fetchMore, variables)
  const refresh = useQueryRefresh(
    eventsQuery,
    connection !== undefined,
    countQuery,
  )

  const updateFilters = useCallback(
    (patch: Partial<AuditFilters>) =>
      setFilters((previous) => {
        const next = { ...previous, ...patch }
        const allowed = actionsForKind(next.targetKind)
        return next.action && !allowed.includes(next.action)
          ? { ...next, action: null }
          : next
      }),
    [],
  )

  return {
    events,
    loading,
    filters,
    updateFilters,
    sorting,
    setSorting,
    refresh,
    ...pagination,
    totalCount: count?.auditEventsCount ?? 0,
  }
}
