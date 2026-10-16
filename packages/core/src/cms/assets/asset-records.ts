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
import { addToSetMap, removeFromSetMap } from '#utils/set-map.js'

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

interface RecordState {
  client: ApolloClient
  records: Map<string, AssetRecord | null>
  confirmed: Set<string>
  listeners: Map<string, Set<() => void>>
  watchers: Set<Watcher>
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

function notify(state: RecordState, id: string) {
  for (const listener of state.listeners.get(id) ?? []) listener()
}

function store(state: RecordState, id: string, record: AssetRecord | null) {
  const { records } = state
  if (records.has(id) && isEqual(records.get(id), record)) return false
  records.set(id, record)
  notify(state, id)
  return true
}

// Sizes a fresh pick on its first render; `load` still confirms it over the network.
function readRecord({ client, records }: RecordState, id: string) {
  if (records.has(id)) return records.get(id)
  const cached = client.cache.readFragment({
    id: assetCacheId(id),
    fragment: AssetFieldEnrichmentDoc,
    fragmentName: 'AssetFieldEnrichment',
  })
  if (cached) records.set(id, toRecord(cached))
  return records.get(id)
}

function isUsed({ listeners, watchers }: RecordState, id: string) {
  return listeners.has(id) || [...watchers].some((watcher) => watcher.uses(id))
}

// An id that was already `null` after a failed load turns gone without a record change.
function confirm(
  state: RecordState,
  ids: string[],
  rows: Map<string, AssetRecord>,
) {
  const { confirmed } = state
  const newlyGone = ids.filter((id) => !confirmed.has(id) && !rows.has(id))
  for (const id of ids) confirmed.add(id)
  const changed = ids.filter((id) => store(state, id, rows.get(id) ?? null))
  const notified = new Set(changed)
  for (const id of newlyGone) if (!notified.has(id)) notify(state, id)
  return changed
}

async function queryRecords(client: ApolloClient, ids: string[]) {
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
  return rows
}

function createLoader(state: RecordState) {
  const inFlight = new Map<string, Promise<unknown>>()

  async function fetchRecords(ids: string[]) {
    try {
      return confirm(state, ids, await queryRecords(state.client, ids))
    } catch {
      for (const id of ids) {
        if (!state.records.has(id)) store(state, id, null)
        queueRetry(id)
      }
      return []
    }
  }

  function load(ids: Iterable<string>, refresh = false) {
    const wanted = [...new Set(ids)]
    const missing = wanted.filter(
      (id) => !inFlight.has(id) && (refresh || !state.confirmed.has(id)),
    )
    if (missing.length > 0) {
      const request = fetchRecords(missing).finally(() => {
        for (const id of missing) inFlight.delete(id)
      })
      for (const id of missing) inFlight.set(id, request)
    }
    return Promise.all(wanted.map((id) => inFlight.get(id))).then(noop)
  }

  const queueRefetch = createQueue(
    (flush) => setTimeout(flush, REFETCH_DELAY_MS),
    async (ids) => {
      const held = ids.filter(
        (id) => state.records.has(id) || isUsed(state, id),
      )
      if (held.length === 0) return
      for (const id of await fetchRecords(held)) {
        for (const watcher of state.watchers) {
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

  return {
    load,
    isLoading: (id: string) => inFlight.has(id),
    queueLoad: createQueue(queueMicrotask, (ids) => void load(ids)),
    queueRefetch,
  }
}

/** Subscribes a listener to the reconnects of the socket carrying the change feed, returning its removal. */
export type OnFeedReconnect = (listener: () => void) => () => void

function createFeedSync(
  state: RecordState,
  queueRefetch: (id: string) => void,
  onReconnect: OnFeedReconnect | undefined,
) {
  let feed: { unsubscribe: () => void } | undefined
  let reopening: ReturnType<typeof setTimeout> | undefined

  const refetchHeld = () => {
    for (const id of state.records.keys()) queueRefetch(id)
  }

  function closeFeed() {
    feed?.unsubscribe()
    feed = undefined
  }

  function reopenLater() {
    closeFeed()
    reopening ??= setTimeout(() => {
      reopening = undefined
      syncFeed()
      refetchHeld()
    }, RETRY_DELAY_MS)
  }

  function openFeed() {
    const changes = state.client
      .subscribe({ query: AssetRecordChangedSubscription })
      .subscribe({
        next: ({ data }) => {
          const change = data?.assetChanged
          if (change?.id && change.event !== 'create') queueRefetch(change.id)
        },
        error: reopenLater,
        complete: reopenLater,
      })
    const stopReconnects = onReconnect?.(refetchHeld)
    feed = {
      unsubscribe() {
        changes.unsubscribe()
        stopReconnects?.()
      },
    }
  }

  function syncFeed() {
    const used = state.listeners.size > 0 || state.watchers.size > 0
    if (used && !feed && reopening === undefined) return openFeed()
    if (used) return
    closeFeed()
    clearTimeout(reopening)
    reopening = undefined
    state.records.clear()
    state.confirmed.clear()
  }

  return syncFeed
}

export function createAssetRecords(
  client: ApolloClient,
  onReconnect?: OnFeedReconnect,
) {
  const state: RecordState = {
    client,
    records: new Map(),
    confirmed: new Set(),
    listeners: new Map(),
    watchers: new Set(),
  }
  const loader = createLoader(state)
  const syncFeed = createFeedSync(state, loader.queueRefetch, onReconnect)
  const read = (id: string) => readRecord(state, id)

  return {
    /** `undefined` while not loaded, `null` when the asset does not exist or its load failed. */
    read,

    /** Whether the server answered that the asset does not exist (any more); false while unknown and after a failed load. */
    gone(id: string) {
      return state.confirmed.has(id) && state.records.get(id) === null
    },

    /** Never rejects. `refresh` also asks for the ids already confirmed. */
    load: loader.load,

    /** A subscriber to an id the session does not hold queues its load. */
    subscribe(id: string, onChange: () => void) {
      if (read(id) === undefined && !loader.isLoading(id)) loader.queueLoad(id)
      addToSetMap(state.listeners, id, onChange)
      syncFeed()
      return () => {
        removeFromSetMap(state.listeners, id, onChange)
        queueMicrotask(syncFeed)
      }
    },

    /** Reports records that changed after their load, among the ids `uses` accepts. */
    watch(uses: Watcher['uses'], onChange: Watcher['onChange']) {
      const watcher = { uses, onChange }
      state.watchers.add(watcher)
      syncFeed()
      return () => {
        state.watchers.delete(watcher)
        queueMicrotask(syncFeed)
      }
    },
  }
}

export type AssetRecords = ReturnType<typeof createAssetRecords>
