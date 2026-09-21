import type { ApolloClient } from '@apollo/client'

import { isEqual } from 'es-toolkit'

import type { AssetFieldEnrichmentFragment } from '#gql/graphql.js'

import { assetCacheId } from '#cms/apollo'
import { assetSize, assetThumbhash } from '#cms/assets/gallery/asset-media.js'
import {
  AssetFieldEnrichmentFragment as AssetFieldEnrichmentDoc,
  AssetFieldPreviewsQuery,
  AssetRecordChangedSubscription,
} from '#fields/asset/operations.js'
import { useFragment as unmask } from '#gql/fragment-masking.js'

import type { Anchor } from './anchor.js'

const LOAD_TIMEOUT_MS = 5000
const REFETCH_DELAY_MS = 100
const RETRY_DELAY_MS = 5000

/** Library data of one asset as the editor session knows it. */
export interface AssetRecord {
  mimeType: string | null
  width: number | null
  height: number | null
  thumbhash: string | null
  altText: string | null
  caption: string | null
  customMetadata: Record<string, unknown> | null
  watermark: boolean
  watermarkPosition: Anchor | null
  updatedAt: string
}

interface Watcher {
  uses: (id: string) => boolean
  onChange: (id: string) => void
}

function toRecord(asset: AssetFieldEnrichmentFragment): AssetRecord {
  const size = assetSize(asset)
  return {
    width: size?.width ?? null,
    height: size?.height ?? null,
    mimeType: asset.contentType,
    thumbhash: assetThumbhash(asset),
    altText: asset.altText ?? null,
    caption: asset.caption ?? null,
    customMetadata: asset.customMetadata as Record<string, unknown> | null,
    watermark: asset.watermark,
    watermarkPosition: asset.watermarkPosition ?? null,
    updatedAt: String(asset.updatedAt),
  }
}

function createQueue(
  schedule: (flush: () => void) => void,
  run: (ids: string[]) => void,
) {
  const queued = new Set<string>()
  return (id: string) => {
    const idle = queued.size === 0
    queued.add(id)
    if (!idle) return
    schedule(() => {
      const ids = [...queued]
      queued.clear()
      run(ids)
    })
  }
}

function noop() {}

export function createAssetRecords(client: ApolloClient) {
  const records = new Map<string, AssetRecord | null>()
  const confirmed = new Set<string>()
  const inFlight = new Map<string, Promise<unknown>>()
  const listeners = new Map<string, Set<() => void>>()
  const watchers = new Set<Watcher>()
  let feed: { unsubscribe: () => void } | undefined
  let reopening: ReturnType<typeof setTimeout> | undefined

  function notify(id: string) {
    for (const listener of listeners.get(id) ?? []) listener()
  }

  function store(id: string, record: AssetRecord | null) {
    if (records.has(id) && isEqual(records.get(id), record)) return false
    records.set(id, record)
    notify(id)
    return true
  }

  // Sizes a fresh pick on its first render; `load` still confirms it over the network.
  function read(id: string) {
    if (records.has(id)) return records.get(id)
    const cached = client.cache.readFragment({
      id: assetCacheId(id),
      fragment: AssetFieldEnrichmentDoc,
      fragmentName: 'AssetFieldEnrichment',
    })
    if (cached) records.set(id, toRecord(cached))
    return records.get(id)
  }

  function isUsed(id: string) {
    return (
      listeners.has(id) || [...watchers].some((watcher) => watcher.uses(id))
    )
  }

  // An id that was already `null` after a failed load turns gone without a record change.
  function confirm(ids: string[], rows: Map<string, AssetRecord>) {
    const newlyGone = ids.filter((id) => !confirmed.has(id) && !rows.has(id))
    for (const id of ids) confirmed.add(id)
    const changed = ids.filter((id) => store(id, rows.get(id) ?? null))
    const notified = new Set(changed)
    for (const id of newlyGone) if (!notified.has(id)) notify(id)
    return changed
  }

  async function fetchRecords(ids: string[]) {
    try {
      const { data } = await client.query({
        query: AssetFieldPreviewsQuery,
        variables: { ids },
        fetchPolicy: 'network-only',
        context: {
          fetchOptions: { signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) },
        },
      })
      const rows = new Map<string, AssetRecord>()
      for (const row of data?.assetPreviews ?? []) {
        const asset = unmask(AssetFieldEnrichmentDoc, row)
        rows.set(asset.rowId, toRecord(asset))
      }
      return confirm(ids, rows)
    } catch {
      for (const id of ids) {
        if (!records.has(id)) store(id, null)
        queueRetry(id)
      }
      return []
    }
  }

  function load(ids: Iterable<string>, refresh = false) {
    const wanted = [...new Set(ids)]
    const missing = wanted.filter(
      (id) => !inFlight.has(id) && (refresh || !confirmed.has(id)),
    )
    if (missing.length > 0) {
      const request = fetchRecords(missing).finally(() => {
        for (const id of missing) inFlight.delete(id)
      })
      for (const id of missing) inFlight.set(id, request)
    }
    return Promise.all(wanted.map((id) => inFlight.get(id))).then(noop)
  }

  const queueLoad = createQueue(queueMicrotask, (ids) => void load(ids))

  const queueRefetch = createQueue(
    (flush) => setTimeout(flush, REFETCH_DELAY_MS),
    async (ids) => {
      const held = ids.filter((id) => records.has(id) || isUsed(id))
      if (held.length === 0) return
      for (const id of await fetchRecords(held)) {
        for (const watcher of watchers) {
          if (watcher.uses(id)) watcher.onChange(id)
        }
      }
    },
  )

  const queueRetry = createQueue(
    (flush) => setTimeout(flush, RETRY_DELAY_MS),
    (ids) => {
      for (const id of ids) queueRefetch(id)
    },
  )

  function openFeed() {
    const reopenLater = () => {
      feed = undefined
      reopening ??= setTimeout(() => {
        reopening = undefined
        syncFeed()
        for (const id of records.keys()) queueRefetch(id)
      }, RETRY_DELAY_MS)
    }
    feed = client
      .subscribe({ query: AssetRecordChangedSubscription })
      .subscribe({
        next: ({ data }) => {
          const change = data?.assetChanged
          if (change?.id && change.event !== 'create') queueRefetch(change.id)
        },
        error: reopenLater,
        complete: reopenLater,
      })
  }

  function syncFeed() {
    const used = listeners.size > 0 || watchers.size > 0
    if (used && !feed && reopening === undefined) return openFeed()
    if (used) return
    feed?.unsubscribe()
    feed = undefined
    clearTimeout(reopening)
    reopening = undefined
    records.clear()
    confirmed.clear()
  }

  return {
    /** `undefined` while not loaded, `null` when the asset does not exist or its load failed. */
    read,

    /** Whether the server answered that the asset does not exist (any more); false while unknown and after a failed load. */
    gone(id: string) {
      return confirmed.has(id) && records.get(id) === null
    },

    /** Never rejects. `refresh` also asks for the ids already confirmed. */
    load,

    /** A subscriber to an id the session does not hold queues its load. */
    subscribe(id: string, onChange: () => void) {
      if (read(id) === undefined && !inFlight.has(id)) queueLoad(id)
      const set = listeners.get(id) ?? new Set()
      listeners.set(id, set.add(onChange))
      syncFeed()
      return () => {
        set.delete(onChange)
        if (set.size === 0) listeners.delete(id)
        queueMicrotask(syncFeed)
      }
    },

    /** Reports records that changed after their load, among the ids `uses` accepts. */
    watch(uses: Watcher['uses'], onChange: Watcher['onChange']) {
      const watcher = { uses, onChange }
      watchers.add(watcher)
      syncFeed()
      return () => {
        watchers.delete(watcher)
        queueMicrotask(syncFeed)
      }
    },
  }
}

export type AssetRecords = ReturnType<typeof createAssetRecords>
