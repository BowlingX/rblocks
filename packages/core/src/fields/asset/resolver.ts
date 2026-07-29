import type { ExternalPreview, ExternalResolver } from '#cms'
import type { AssetDeliveryConfig } from '#cms/assets'

import { assetDownloadUrl, imageProxySources } from '#cms/assets'

import type { AssetDeliveryRaw, AssetFieldValue } from './types.js'

// The shape the external engine hands the `blocks:asset` resolver.
interface AssetResolverInput {
  value: AssetFieldValue | AssetFieldValue[] | null
  config?: AssetDeliveryConfig
}

/** Transport that turns a batch of asset ids + a delivery config into raw rows. */
export type FetchAssetDelivery = (
  ids: string[],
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

/** Transport that fetches enrichment for a batch of asset ids in the editor. */
export type FetchAssetPreviews = (
  ids: string[],
  signal?: AbortSignal,
) => Promise<Map<string, AssetPreviewEnrichment>>

function toMarkers(value: AssetResolverInput['value']): AssetFieldValue[] {
  if (!value) return []
  return Array.isArray(value) ? value : [value]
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
  }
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
      toMarkers(input.value).map((marker) => rowFor(marker, input.config)),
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

    const groups = new Map<
      string,
      { config: AssetDeliveryConfig | undefined; ids: Set<string> }
    >()
    for (const input of typed) {
      const key = JSON.stringify(input.config ?? null)
      let group = groups.get(key)
      if (!group) {
        group = { config: input.config, ids: new Set() }
        groups.set(key, group)
      }
      for (const marker of toMarkers(input.value)) group.ids.add(marker.id)
    }

    const byConfig = new Map<string, Map<string, AssetDeliveryRaw>>()
    await Promise.all(
      [...groups.entries()].map(async ([key, group]) => {
        byConfig.set(
          key,
          await fetchDelivery([...group.ids], group.config, context.signal),
        )
      }),
    )

    return mapInputs(
      typed,
      (marker, config) =>
        byConfig.get(JSON.stringify(config ?? null))?.get(marker.id) ??
        missingRaw(marker),
    )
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
  const { src, sources } = imageProxySources(marker.id, config?.image, base)
  return { ...row, src, sources }
}

/**
 * Store preview for the editor: synchronous delivery rows from the marker via
 * the auth-gated proxy route, so images render while the resolver's
 * enrichment fetch is in flight.
 */
export function createEditorAssetPreview(options?: {
  proxyBase?: string
}): ExternalPreview {
  const base = options?.proxyBase
  return (value, config) => {
    const typed = value as AssetResolverInput['value']
    return shapeLike(
      typed,
      toMarkers(typed).map((marker) =>
        editorRow(marker, config as AssetDeliveryConfig | undefined, base),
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

    let enrichment = new Map<string, AssetPreviewEnrichment>()
    const ids = [
      ...new Set(typed.flatMap((i) => toMarkers(i.value)).map((m) => m.id)),
    ]
    if (fetchPreviews && ids.length > 0) {
      try {
        enrichment = await fetchPreviews(ids, context.signal)
      } catch {
        enrichment = new Map()
      }
    }

    return mapInputs(typed, (marker, config) => {
      const row = editorRow(marker, config, proxyBase)
      const preview = enrichment.get(marker.id)
      if (!preview) return row
      return {
        ...row,
        mimeType: preview.mimeType,
        altText: preview.altText,
        customMetadata: preview.customMetadata,
        width: preview.width ?? row.width,
        height: preview.height ?? row.height,
        thumbhash: preview.thumbhash ?? row.thumbhash,
      }
    })
  }
}
