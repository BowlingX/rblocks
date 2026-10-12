'use client'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { OpsSelection } from '#cms/publish'

import { Alert } from '#ui/alert'
import { useDebouncedValue } from '#ui/shared/use-debounced-value.js'

import { PublishReferenceWarningsQuery } from './operations.js'
import { messages } from './references.lang.js'
import { useUsageRows } from './use-node-usages.js'

const FETCH_REFERENCES = 50
const SHOWN_SOURCES = 5
const SELECTION_SETTLE_MS = 300

interface PublishReferenceWarningsProps {
  publishId: string
  selection: OpsSelection
}

/** Warns when the selected publish makes content live that references items, pages or symbols which will not be live after it. */
export function PublishReferenceWarnings({
  publishId,
  selection,
}: PublishReferenceWarningsProps) {
  const intl = useIntl()
  const settled = useDebouncedValue(selection, SELECTION_SETTLE_MS)
  const { data, previousData } = useQuery(PublishReferenceWarningsQuery, {
    variables: { publishId, ...settled, first: FETCH_REFERENCES },
    fetchPolicy: 'network-only',
  })
  const connection = (data ?? previousData)?.publishReferenceWarnings
  const more = connection?.pageInfo.hasNextPage ?? false
  const { refs, rows } = useUsageRows(connection?.nodes)
  if (refs.length === 0) return null

  const untitled = intl.formatMessage(messages.untitled)
  return (
    <Alert
      variant="warning"
      title={
        more
          ? intl.formatMessage(messages.publishWarningMore, {
              count: FETCH_REFERENCES,
            })
          : intl.formatMessage(messages.publishWarning, { count: refs.length })
      }
    >
      <ul>
        {rows.slice(0, SHOWN_SOURCES).map((row) => (
          <li key={row.sourceId}>
            {row.name ?? untitled} → {row.targets.join(', ') || untitled}
          </li>
        ))}
        {rows.length > SHOWN_SOURCES || more ? (
          <li>{intl.formatMessage(messages.andMore)}</li>
        ) : null}
      </ul>
    </Alert>
  )
}
