'use client'

import { createContext, use, useCallback, useSyncExternalStore } from 'react'

import type { AssetRecords } from './asset-records.js'

function noop() {}

const NO_ASSET_RECORDS: AssetRecords = {
  read: () => null,
  gone: () => false,
  load: () => Promise.resolve(),
  subscribe: () => noop,
  watch: () => noop,
}

export const AssetRecordsContext = createContext<AssetRecords>(NO_ASSET_RECORDS)

export function useAssetRecord(id: string | null) {
  const records = use(AssetRecordsContext)
  const read = () => (id ? records.read(id) : undefined)
  return useSyncExternalStore(
    useCallback(
      (onChange: () => void) => (id ? records.subscribe(id, onChange) : noop),
      [records, id],
    ),
    read,
    read,
  )
}

/** True once the server confirmed the asset is gone, e.g. deleted from the library. */
export function useAssetGone(id: string | null) {
  const records = use(AssetRecordsContext)
  const read = () => (id ? records.gone(id) : false)
  return useSyncExternalStore(
    useCallback(
      (onChange: () => void) => (id ? records.subscribe(id, onChange) : noop),
      [records, id],
    ),
    read,
    read,
  )
}
