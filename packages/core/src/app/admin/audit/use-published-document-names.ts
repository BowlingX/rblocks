import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useFragment } from '#gql/fragment-masking.js'

import { AdminAuditEventsQuery, AuditEventRowFragment } from '../operations.js'
import { documentIdOf } from './audit-event-format.js'

const PUBLISHED_EVENTS_LIMIT = 200

/** Document names as recorded by the publish's own page and symbol events. */
export function usePublishedDocumentNames(publishId: string | null) {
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
