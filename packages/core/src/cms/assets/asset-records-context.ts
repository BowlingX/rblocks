'use client'

import { createContext, use, useCallback, useSyncExternalStore } from 'react'

import type { AssetRecords } from './asset-records.js'

function noop() {}

/** Records that hold nothing, load nothing and never change; the default and the base of test stubs. */
export const NO_ASSET_RECORDS: AssetRecords = {
  read: () => null,
  gone: () => false,
  load: () => Promise.resolve(),
  subscribe: () => noop,
  refreshAll: noop,
  watch: () => noop,
}

export const AssetRecordsContext = createContext<AssetRecords>(NO_ASSET_RECORDS)

function useAssetRecordsValue<T>(
  id: string | null,
  select: (records: AssetRecords, id: string | null) => T,
) {
  const records = use(AssetRecordsContext)
  const read = () => select(records, id)
  return useSyncExternalStore(
    useCallback(
      (onChange: () => void) => (id ? records.subscribe(id, onChange) : noop),
      [records, id],
    ),
    read,
    read,
  )
}

const readRecord = (records: AssetRecords, id: string | null) =>
  id ? records.read(id) : undefined

const readGone = (records: AssetRecords, id: string | null) =>
  id ? records.gone(id) : false

export function useAssetRecord(id: string | null) {
  return useAssetRecordsValue(id, readRecord)
}

/** True once the server confirmed the asset is gone, e.g. deleted from the library. */
export function useAssetGone(id: string | null) {
  return useAssetRecordsValue(id, readGone)
}
