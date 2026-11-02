'use client'

import { use, useEffect } from 'react'

import type { PageDocument } from '#cms/document/create-page-document.js'
import type { SchemaRegistry } from '#cms/document/types.js'
import type { ExternalDataStore } from '#cms/external-data/store/create-store.js'

import { AssetRecordsContext } from '#cms/assets/asset-records-context.js'
import { allDocsOf } from '#cms/document/create-page-document.js'
import { referenceKey } from '#cms/static/serialize.js'
import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'

export function useAssetRecordRefresh(
  doc: PageDocument<SchemaRegistry>,
  externalDataStore: ExternalDataStore | undefined,
) {
  const records = use(AssetRecordsContext)
  useEffect(() => {
    if (!externalDataStore) return
    return records.watch(
      (id) =>
        allDocsOf(doc).some((d) => d.references.has(referenceKey('asset', id))),
      (id) =>
        externalDataStore.refreshResolver(
          ASSET_RESOLVER_NAME,
          referenceKey('asset', id),
        ),
    )
  }, [records, doc, externalDataStore])
}
