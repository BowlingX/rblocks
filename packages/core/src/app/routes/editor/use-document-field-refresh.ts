'use client'

import { useCallback, useRef } from 'react'

import { useSubscription } from '@apollo/client/react'

import type { ExternalDataStore } from '#cms'
import type { DocumentListConfig } from '#fields/document-query/config.js'

import { COLLECTION_REFRESH_BURST } from '#cms/collections/use-collection-refresh.js'
import { DocumentTreeChangedSubscription } from '#cms/document-tree/operations.js'
import {
  DocumentMetaChangedSubscription,
  DocumentVariantChangedSubscription,
} from '#cms/document-variants/operations.js'
import { PublishChangedSubscription } from '#cms/publish/operations.js'
import { DOCUMENTS_RESOLVER_NAME } from '#schema/document.js'
import { useBurstScheduler } from '#utils/use-burst-scheduler.js'

type Changed = Set<string> | 'all'

/** Re-resolves the page's document lists once per burst of tree, variant and publish changes, and those of a type whose draft meta changed. */
export function useDocumentFieldRefresh(
  externalDataStore: ExternalDataStore | undefined,
) {
  const changed = useRef<Changed>(new Set())
  const schedule = useBurstScheduler(() => {
    const types = changed.current
    changed.current = new Set()
    externalDataStore?.refreshResolver(
      DOCUMENTS_RESOLVER_NAME,
      undefined,
      types === 'all'
        ? undefined
        : ({ resolverConfig }) =>
            (resolverConfig as DocumentListConfig).types.some((type) =>
              types.has(type),
            ),
    )
  }, COLLECTION_REFRESH_BURST)
  const note = useCallback(
    (type?: string | null) => {
      if (!type) changed.current = 'all'
      else if (changed.current !== 'all') changed.current.add(type)
      schedule()
    },
    [schedule],
  )
  const all = useCallback(() => note(), [note])
  useSubscription(DocumentTreeChangedSubscription, {
    ignoreResults: true,
    onData: all,
  })
  useSubscription(DocumentVariantChangedSubscription, {
    ignoreResults: true,
    onData: all,
  })
  useSubscription(DocumentMetaChangedSubscription, {
    ignoreResults: true,
    onData({ data }) {
      note(data.data?.documentMetaChanged?.type)
    },
  })
  useSubscription(PublishChangedSubscription, {
    ignoreResults: true,
    onData({ data }) {
      if (data.data?.publishChanged?.publish?.status === 'applied') all()
    },
  })
}
