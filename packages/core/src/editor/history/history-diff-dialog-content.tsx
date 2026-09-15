'use client'

import { useMemo, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import {
  DiffDialogFrame,
  type DiffLayout,
  DiffLayoutToggle,
  DocumentDiff,
} from '#cms/content-diff'
import { DocumentPublishHistoryDiffQuery } from '#cms/restore/operations.js'
import { EmptyState } from '#ui/empty-state'
import { LazyFallback } from '#ui/surface'
import { Text } from '#ui/text'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { messages } from './history-dialog.lang.js'

export function HistoryDiffDialogContent({ historyId }: { historyId: string }) {
  const intl = useIntl()
  const [layout, setLayout] = useState<DiffLayout>('split')
  const { data, loading } = useQuery(DocumentPublishHistoryDiffQuery, {
    variables: { historyId },
  })
  const version = data?.documentPublishHistory ?? null
  const diff = useMemo(
    () =>
      version
        ? {
            before: version.previous?.content ?? null,
            after: version.content,
            beforeMetadata: version.previous?.metadata ?? null,
            afterMetadata: version.metadata,
          }
        : null,
    [version],
  )

  if (loading && !version) return <LazyFallback />
  if (!version || !diff) {
    return <EmptyState title={intl.formatMessage(messages.diffUnavailable)} />
  }
  return (
    <DiffDialogFrame
      toolbarLabel={intl.formatMessage(messages.diffToolbar)}
      toolbar={<DiffLayoutToggle value={layout} onChange={setLayout} />}
      toolbarEnd={
        <Text variant="secondary" size="sm">
          {version.previous
            ? intl.formatMessage(messages.comparedWith, {
                date: intl.formatDate(
                  version.previous.createdAt,
                  DATETIME_DISPLAY_FORMAT,
                ),
              })
            : intl.formatMessage(messages.firstVersion)}
        </Text>
      }
    >
      <DocumentDiff diff={diff} layout={layout} />
    </DiffDialogFrame>
  )
}
