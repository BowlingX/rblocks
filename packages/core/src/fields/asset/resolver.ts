import { omit } from 'es-toolkit'

import type { ExternalPreview, ExternalResolver } from '#cms'
import type { AssetRecord, AssetRecords } from '#cms/assets/asset-records.js'
import type { ResolveRequest } from '#cms/external-data/types.js'
import type { RichTextAssetsMeta } from '#schema'

import {
  type AssetDeliveryConfig,
  MAX_ASSET_DELIVERY_REQUESTS,
} from '#cms/assets/delivery-config.js'
import { parseImgproxyOptions } from '#cms/assets/imgproxy.js'
import { assetDownloadUrl, imageProxySources } from '#cms/assets/proxy-url.js'

import type { AssetDeliveryRaw, AssetFieldValue } from './types.js'

import { ASSET_RESOLVER_NAME } from './control-names.js'
import {
  markerVariantKey,
  placementEditChain,
  toAssetMarkers,
} from './helpers.js'

/** The shape the external engine hands the `blocks:asset` resolver. */
export interface AssetResolverInput {
  value: AssetFieldValue | AssetFieldValue[] | null
  config?: AssetDeliveryConfig
}

const WATERMARK_KEYS = ['watermark', 'watermarkPosition'] as const

function withoutWatermarkSegment(transform: string) {
  const options = parseImgproxyOptions(transform)
  if (!options) return transform
  options.delete('wmp')
  return [...options.values()].join('/')
}

function withoutInputOverrides({
  value,
  config,
}: AssetResolverInput): AssetResolverInput {
  const transform = config?.image?.transform
  return {
    value: Array.isArray(value)
      ? value.map((marker) => omit(marker, WATERMARK_KEYS))
      : value && omit(value, WATERMARK_KEYS),
    config: transform
      ? {
          ...config,
          image: {
            ...config.image,
            transform: withoutWatermarkSegment(transform),
          },
        }
      : config,
  }
}

/** The request with every watermark override dropped, for a caller who may not lift or move the mark. */
export function withoutWatermarkOverrides(
  request: ResolveRequest,
): ResolveRequest {
  if (request.resolver !== ASSET_RESOLVER_NAME) return request
  return {
    ...request,
    inputs: request.inputs.map((input) =>
      withoutInputOverrides(input as AssetResolverInput),
    ),
  }
}

/** The delivery config of a placement, `undefined` while it configures no image delivery. */
export function deliveryConfigOf(
  placement: Pick<RichTextAssetsMeta, 'image'> | null | undefined,
): AssetDeliveryConfig | undefined {
  return placement?.image ? { image: placement.image } : undefined
}

/** The resolver input of a placement's markers, as the external engine builds it for a field. */
export function assetResolverInput(
  value: AssetResolverInput['value'],
  placement: Pick<RichTextAssetsMeta, 'image'> | null | undefined,
) {
  const config = deliveryConfigOf(placement)
  return config ? { value, config } : { value }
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

function withEnrichment(
  row: AssetDeliveryRaw,
  enrichment: AssetRecord | null | undefined,
): AssetDeliveryRaw {
  if (!enrichment) return row
  return {
    ...row,
    mimeType: enrichment.mimeType,
    altText: enrichment.altText,
    caption: enrichment.caption,
    customMetadata: enrichment.customMetadata,
    width: enrichment.width,
    height: enrichment.height,
    thumbhash: enrichment.thumbhash,
  }
}

function missingRaw(
  marker: AssetFieldValue,
  edit = placementEditChain(marker),
): AssetDeliveryRaw {
  return {
    id: marker.id,
    kind: marker.kind,
    mimeType: null,
    width: null,
    height: null,
    thumbhash: null,
    src: null,
    sources: [],
    downloadUrl: null,
    altText: null,
    caption: null,
    customMetadata: null,
    transform: edit || null,
  }
}

/** The marker's delivery request beside the key its row comes back under. */
function assetVariantOf(marker: AssetFieldValue) {
  const request: AssetDeliveryRequest = {
    id: marker.id,
    transform: placementEditChain(marker) || undefined,
  }
  return { request, key: markerVariantKey(marker) }
}

function shapeLike(
  value: AssetResolverInput['value'],
  raws: AssetDeliveryRaw[],
): AssetDeliveryRaw | AssetDeliveryRaw[] | null {
  return Array.isArray(value) ? raws : (raws[0] ?? null)
}

// Each distinct config is its own backend call; a page declares only a few.
const MAX_DELIVERY_GROUPS = 32

function groupKey(config: AssetDeliveryConfig | undefined) {
  return JSON.stringify(config?.image ?? null)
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

/** Chunks run one after another, so many configs cannot multiply concurrent backend calls. */
async function fetchInChunks(
  fetchDelivery: FetchAssetDelivery,
  requests: AssetDeliveryRequest[],
  config: AssetDeliveryConfig | undefined,
  signal: AbortSignal | undefined,
): Promise<Map<string, AssetDeliveryRaw>> {
  const rows = await fetchDelivery(
    requests.slice(0, MAX_ASSET_DELIVERY_REQUESTS),
    config,
    signal,
  )
  if (requests.length <= MAX_ASSET_DELIVERY_REQUESTS) return rows
  const rest = await fetchInChunks(
    fetchDelivery,
    requests.slice(MAX_ASSET_DELIVERY_REQUESTS),
    config,
    signal,
  )
  return new Map([...rows, ...rest])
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
      const key = groupKey(input.config)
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

    if (groups.size > MAX_DELIVERY_GROUPS) {
      throw new Error(
        `One asset resolve takes at most ${MAX_DELIVERY_GROUPS} delivery configs`,
      )
    }

    const byConfig = new Map<string, Map<string, AssetDeliveryRaw>>()
    await Promise.all(
      [...groups.entries()].map(async ([key, group]) => {
        byConfig.set(
          key,
          await fetchInChunks(
            fetchDelivery,
            [...group.requests.values()],
            group.config,
            context.signal,
          ),
        )
      }),
    )

    return mapInputs(typed, (marker, config) => {
      const { key } = assetVariantOf(marker)
      return byConfig.get(groupKey(config))?.get(key) ?? missingRaw(marker)
    })
  }
}

/** The editor's delivery row of one marker; it has no URLs while its record is `undefined` (loading) and once the asset is `gone`. */
export function editorAssetRow(
  marker: AssetFieldValue,
  config: AssetDeliveryConfig | undefined,
  base: string | undefined,
  record: AssetRecord | null | undefined,
  gone = false,
): AssetDeliveryRaw {
  if (gone) return missingRaw(marker)
  const edit = placementEditChain(marker)
  const version = record?.updatedAt
  // Until the record settles: an unversioned, unsized image would load and then be replaced.
  const settledImage = marker.kind === 'image' && record !== undefined
  return withEnrichment(
    {
      ...missingRaw(marker, edit),
      downloadUrl: assetDownloadUrl(marker.id, base, version),
      ...(settledImage &&
        imageProxySources(marker.id, {
          image: config?.image,
          edit,
          basePath: base,
          version,
        })),
    },
    record,
  )
}

function recordOf(records: AssetRecords | undefined, id: string) {
  return records ? records.read(id) : null
}

/**
 * Store preview for the editor: synchronous delivery rows from the marker via
 * the auth-gated proxy route, filled from the records the session holds.
 */
export function createEditorAssetPreview(options?: {
  proxyBase?: string
  records?: AssetRecords
}): ExternalPreview {
  const { proxyBase, records } = options ?? {}
  return (value, config) => {
    const typed = value as AssetResolverInput['value']
    return shapeLike(
      typed,
      toAssetMarkers(typed).map((marker) =>
        editorAssetRow(
          marker,
          config as AssetDeliveryConfig | undefined,
          proxyBase,
          recordOf(records, marker.id),
          records?.gone(marker.id),
        ),
      ),
    )
  }
}

/**
 * Editor resolver: local proxy-route rows merged with the asset records, loaded
 * in one deduped batch. A failed load degrades to the local rows so the canvas
 * never flips to an error state over a metadata fetch.
 */
export function createEditorAssetResolver(options?: {
  proxyBase?: string
  records?: AssetRecords
}): ExternalResolver {
  const { proxyBase, records } = options ?? {}

  return async (inputs, context) => {
    const typed = inputs as AssetResolverInput[]
    await records?.load(
      typed.flatMap((input) => toAssetMarkers(input.value)).map((m) => m.id),
      context.refresh,
    )
    return mapInputs(typed, (marker, config) =>
      editorAssetRow(
        marker,
        config,
        proxyBase,
        recordOf(records, marker.id),
        records?.gone(marker.id),
      ),
    )
  }
}
