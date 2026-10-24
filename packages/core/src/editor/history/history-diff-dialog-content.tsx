'use client'

import { type ReactNode, useState } from 'react'

import type {
  ResultOf,
  TypedDocumentNode,
} from '@graphql-typed-document-node/core'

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

interface VersionDiffProps<Data, Current extends Version> {
  historyId: string
  query: TypedDocumentNode<Data, { historyId: string }>
  /** The version `historyId` names in the result; absent while it loads. */
  versionOf: (data: Data) => Current | null | undefined
  children: (version: Current, layout: DiffLayout) => ReactNode
}

function VersionDiff<Data, Current extends Version>({
  historyId,
  query,
  versionOf,
  children,
}: VersionDiffProps<Data, Current>) {
  const intl = useIntl()
  const [layout, setLayout] = useState<DiffLayout>('split')
  const { data, loading } = useQuery(query, { variables: { historyId } })
  const version = data === undefined ? undefined : versionOf(data)
  if (!version) return <DiffState loading={loading} />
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
      {children(version, layout)}
    </DiffDialogFrame>
  )
}

const documentVersion = (
  data: ResultOf<typeof DocumentPublishHistoryDiffQuery>,
) => data.documentPublishHistory

const itemVersion = (data: ResultOf<typeof CollectionItemHistoryDiffQuery>) =>
  data.collectionItemHistory

export function HistoryDiffDialogContent({
  historyId,
  kind,
}: {
  historyId: string
  kind: VersionKind
}) {
  return kind === 'item' ? (
    <VersionDiff
      key="item"
      historyId={historyId}
      query={CollectionItemHistoryDiffQuery}
      versionOf={itemVersion}
    >
      {(version, layout) => (
        <ItemDiff
          before={version.previous?.data}
          after={version.data}
          layout={layout}
        />
      )}
    </VersionDiff>
  ) : (
    <VersionDiff
      key="document"
      historyId={historyId}
      query={DocumentPublishHistoryDiffQuery}
      versionOf={documentVersion}
    >
      {(version, layout) => (
        <DocumentDiff
          before={version.previous}
          after={version}
          layout={layout}
        />
      )}
    </VersionDiff>
  )
}
