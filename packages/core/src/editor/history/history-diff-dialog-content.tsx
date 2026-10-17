'use client'

import { type ReactNode, useState } from 'react'

import { useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { CollectionItemHistoryDiffQuery } from '#cms/collections/operations.js'
import {
  DiffDialogFrame,
  type DiffLayout,
  DiffLayoutToggle,
  DiffState,
  DocumentDiff,
  ItemDiff,
} from '#cms/content-diff'
import { DocumentPublishHistoryDiffQuery } from '#cms/restore/operations.js'
import { Text } from '#ui/text'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { messages } from './history-dialog.lang.js'

export type VersionKind = 'document' | 'item'

interface Version {
  createdAt: string
  previous?: { createdAt: string } | null
}

function VersionDiffFrame({
  version,
  children,
}: {
  version: Version
  children: (layout: DiffLayout) => ReactNode
}) {
  const intl = useIntl()
  const [layout, setLayout] = useState<DiffLayout>('split')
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
      {children(layout)}
    </DiffDialogFrame>
  )
}

function DocumentVersionDiff({ historyId }: { historyId: string }) {
  const { data, loading } = useQuery(DocumentPublishHistoryDiffQuery, {
    variables: { historyId },
  })
  const version = data?.documentPublishHistory
  if (!version) return <DiffState loading={loading} />
  return (
    <VersionDiffFrame version={version}>
      {(layout) => (
        <DocumentDiff
          before={version.previous}
          after={version}
          layout={layout}
        />
      )}
    </VersionDiffFrame>
  )
}

function ItemVersionDiff({ historyId }: { historyId: string }) {
  const { data, loading } = useQuery(CollectionItemHistoryDiffQuery, {
    variables: { historyId },
  })
  const version = data?.collectionItemHistory
  if (!version) return <DiffState loading={loading} />
  return (
    <VersionDiffFrame version={version}>
      {(layout) => (
        <ItemDiff
          before={version.previous?.data}
          after={version.data}
          layout={layout}
        />
      )}
    </VersionDiffFrame>
  )
}

export function HistoryDiffDialogContent({
  historyId,
  kind,
}: {
  historyId: string
  kind: VersionKind
}) {
  return kind === 'item' ? (
    <ItemVersionDiff historyId={historyId} />
  ) : (
    <DocumentVersionDiff historyId={historyId} />
  )
}
