'use client'

import { useSubscription } from '@apollo/client/react'

import type { ExternalDataStore } from '#cms'

import { COLLECTION_REFRESH_BURST } from '#cms/collections/use-collection-refresh.js'
import { DocumentTreeChangedSubscription } from '#cms/document-tree/operations.js'
import {
  DocumentMetaChangedSubscription,
  DocumentVariantChangedSubscription,
} from '#cms/document-variants/operations.js'
import { PublishChangedSubscription } from '#cms/publish/operations.js'
import { DOCUMENTS_RESOLVER_NAME } from '#schema/document.js'
import { useBurstScheduler } from '#utils/use-burst-scheduler.js'

/** Re-resolves the page's document lists once per burst of tree, variant, draft meta and publish changes. */
export function useDocumentFieldRefresh(
  externalDataStore: ExternalDataStore | undefined,
) {
  const schedule = useBurstScheduler(
    () => externalDataStore?.refreshResolver(DOCUMENTS_RESOLVER_NAME),
    COLLECTION_REFRESH_BURST,
  )
  useSubscription(DocumentTreeChangedSubscription, {
    ignoreResults: true,
    onData: schedule,
  })
  useSubscription(DocumentVariantChangedSubscription, {
    ignoreResults: true,
    onData: schedule,
  })
  useSubscription(DocumentMetaChangedSubscription, {
    ignoreResults: true,
    onData: schedule,
  })
  useSubscription(PublishChangedSubscription, {
    ignoreResults: true,
    onData({ data }) {
      if (data.data?.publishChanged?.publish?.status === 'applied') schedule()
    },
  })
}
