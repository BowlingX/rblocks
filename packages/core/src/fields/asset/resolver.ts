import type { ExternalPreview, ExternalResolver } from '#cms'
import type { AssetDeliveryConfig } from '#cms/assets/delivery-config.js'

import { assetDownloadUrl, imageProxySources } from '#cms/assets/proxy-url.js'

import type { AssetDeliveryRaw, AssetFieldValue } from './types.js'

import { markerEditChain, markerVariantKey, toAssetMarkers } from './helpers.js'

// The shape the external engine hands the `blocks:asset` resolver.
interface AssetResolverInput {
  value: AssetFieldValue | AssetFieldValue[] | null
  config?: AssetDeliveryConfig
}

/** One asset to deliver, plus the per-value edit chain that makes it a distinct rendition. */
export interface AssetDeliveryRequest {
  id: string
  transform?: string
}

/** Transport turning delivery requests into raw rows, keyed by {@link markerVariantKey}. */
export type FetchAssetDelivery = (
  requests: AssetDeliveryRequest[],
  config?: AssetDeliveryConfig,
  signal?: AbortSignal,
) => Promise<Map<string, AssetDeliveryRaw>>

/** Mutable per-asset data merged into locally-built editor rows. */
export interface AssetPreviewEnrichment {
  mimeType: string | null
  width: number | null
  height: number | null
  thumbhash: string | null
  altText: string | null
  customMetadata: Record<string, unknown> | null
}

/** Transport that fetches enrichment for a batch of asset ids in the editor; `refresh` bypasses anything cached. */
export type FetchAssetPreviews = (
  ids: string[],
  signal?: AbortSignal,
  refresh?: boolean,
) => Promise<Map<string, AssetPreviewEnrichment>>

/** Synchronous lookup of already-known enrichment, for the preview row. */
export type ReadAssetEnrichment = (
  id: string,
) => AssetPreviewEnrichment | undefined

/** The marker's snapshot stands in wherever enrichment has no better answer. */
function withEnrichment(
  row: AssetDeliveryRaw,
  enrichment: AssetPreviewEnrichment | undefined,
): AssetDeliveryRaw {
  if (!enrichment) return row
  return {
    ...row,
    mimeType: enrichment.mimeType,
    altText: enrichment.altText,
    customMetadata: enrichment.customMetadata,
    width: enrichment.width ?? row.width,
    height: enrichment.height ?? row.height,
    thumbhash: enrichment.thumbhash ?? row.thumbhash,
  }
}

function missingRaw(marker: AssetFieldValue): AssetDeliveryRaw {
  return {
    id: marker.id,
    kind: marker.kind,
    mimeType: null,
    width: marker.width ?? null,
    height: marker.height ?? null,
    thumbhash: marker.thumbhash ?? null,
    src: null,
    sources: [],
    downloadUrl: null,
    altText: null,
    customMetadata: null,
    transform: markerEditChain(marker) || null,
  }
}

/** The marker's delivery request beside the key its row comes back under. */
function assetVariantOf(marker: AssetFieldValue) {
  const request: AssetDeliveryRequest = {
    id: marker.id,
    transform: markerEditChain(marker) || undefined,
  }
  return { request, key: markerVariantKey(marker) }
}

function shapeLike(
  value: AssetResolverInput['value'],
  raws: AssetDeliveryRaw[],
): AssetDeliveryRaw | AssetDeliveryRaw[] | null {
  return Array.isArray(value) ? raws : (raws[0] ?? null)
}

type RowFor = (
  marker: AssetFieldValue,
  config: AssetDeliveryConfig | undefined,
) => AssetDeliveryRaw

function mapInputs(inputs: AssetResolverInput[], rowFor: RowFor) {
  return inputs.map((input) =>
    shapeLike(
      input.value,
      toAssetMarkers(input.value).map((marker) => rowFor(marker, input.config)),
    ),
  )
}

/**
 * Static-render resolver: one `fetchDelivery` call per distinct config across
 * all inputs, mapped back to each input's single/array shape. The field's
 * `map` is applied afterward by `descriptor.select`.
 */
export function createAssetResolver(
  fetchDelivery: FetchAssetDelivery,
): ExternalResolver {
  return async (inputs, context) => {
    const typed = inputs as AssetResolverInput[]

    // Deduped by variant: one batch can hold the same asset with two edits.
    const groups = new Map<
      string,
      {
        config: AssetDeliveryConfig | undefined
        requests: Map<string, AssetDeliveryRequest>
      }
    >()
    for (const input of typed) {
      const key = JSON.stringify(input.config ?? null)
      let group = groups.get(key)
      if (!group) {
        group = { config: input.config, requests: new Map() }
        groups.set(key, group)
      }
      for (const marker of toAssetMarkers(input.value)) {
        const { request, key: variant } = assetVariantOf(marker)
        group.requests.set(variant, request)
      }
    }

    const byConfig = new Map<string, Map<string, AssetDeliveryRaw>>()
    await Promise.all(
      [...groups.entries()].map(async ([key, group]) => {
        byConfig.set(
          key,
          await fetchDelivery(
            [...group.requests.values()],
            group.config,
            context.signal,
          ),
        )
      }),
    )

    return mapInputs(typed, (marker, config) => {
      const { key } = assetVariantOf(marker)
      return (
        byConfig.get(JSON.stringify(config ?? null))?.get(key) ??
        missingRaw(marker)
      )
    })
  }
}

function editorRow(
  marker: AssetFieldValue,
  config: AssetDeliveryConfig | undefined,
  base: string | undefined,
): AssetDeliveryRaw {
  const row = {
    ...missingRaw(marker),
    downloadUrl: assetDownloadUrl(marker.id, base),
  }
  if (marker.kind !== 'image') return row
  const { src, sources } = imageProxySources(marker.id, {
    image: config?.image,
    edit: markerEditChain(marker),
    basePath: base,
  })
  return { ...row, src, sources }
}

/**
 * Store preview for the editor: synchronous delivery rows from the marker via
 * the auth-gated proxy route, so images render while the resolver's
 * enrichment fetch is in flight. `readEnrichment` fills the metadata half from
 * what is already known.
 */
export function createEditorAssetPreview(options?: {
  proxyBase?: string
  readEnrichment?: ReadAssetEnrichment
}): ExternalPreview {
  const { proxyBase, readEnrichment } = options ?? {}
  return (value, config) => {
    const typed = value as AssetResolverInput['value']
    return shapeLike(
      typed,
      toAssetMarkers(typed).map((marker) =>
        withEnrichment(
          editorRow(
            marker,
            config as AssetDeliveryConfig | undefined,
            proxyBase,
          ),
          readEnrichment?.(marker.id),
        ),
      ),
    )
  }
}

/**
 * Editor resolver: local proxy-route rows merged with one deduped
 * `fetchPreviews` batch (`altText`/`customMetadata`/`mimeType`). Enrichment
 * failures degrade to the local rows so the canvas never flips to an error
 * state over a metadata fetch.
 */
export function createEditorAssetResolver(options?: {
  proxyBase?: string
  fetchPreviews?: FetchAssetPreviews
}): ExternalResolver {
  const { proxyBase, fetchPreviews } = options ?? {}

  return async (inputs, context) => {
    const typed = inputs as AssetResolverInput[]

    // Keyed by id: enrichment is per-asset, so variants share one row.
    let enrichment = new Map<string, AssetPreviewEnrichment>()
    const ids = [
      ...new Set(
        typed.flatMap((i) => toAssetMarkers(i.value)).map((m) => m.id),
      ),
    ]
    if (fetchPreviews && ids.length > 0) {
      try {
        enrichment = await fetchPreviews(ids, context.signal, context.refresh)
      } catch {
        enrichment = new Map()
      }
    }

    return mapInputs(typed, (marker, config) =>
      withEnrichment(
        editorRow(marker, config, proxyBase),
        enrichment.get(marker.id),
      ),
    )
  }
}
