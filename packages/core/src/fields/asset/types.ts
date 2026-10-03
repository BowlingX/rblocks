import type * as z from 'zod'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { NormPoint } from '#ui/image-editor/image-transform.js'

import type { MAP_PLACEMENT_KEYS } from './helpers.js'
import type { assetMetadataOverrideSchema } from './overrides.js'
import type { assetPlacementSchema } from './placement-schema.js'

/** A workspace's custom asset-metadata schema, as passed to `createAssetField`. */
export type AssetMetadataSchema = z.ZodObject<z.ZodRawShape>

/**
 * The stored asset reference. `$asset` marks it for schema-less detection;
 * every other key describes this one placement. Dimensions, placeholder and
 * metadata live on the asset and are read at render time.
 */
export interface AssetFieldValue extends z.output<typeof assetPlacementSchema> {
  /** Marker that identifies asset values inside content JSON, always `true`. */
  $asset: true
  /** Stable id of the referenced asset. */
  id: string
  /** Asset category, fixed at upload. */
  kind: AssetKind
}

/** Per-placement overrides of asset metadata keys; a key that is not overridden is omitted. */
export type AssetMetadataOverride = z.output<typeof assetMetadataOverrideSchema>

/** One srcset entry produced by the image proxy. */
export interface AssetDeliverySource {
  width: number
  url: string
}

/**
 * Raw asset fields handed to the `map` function. `customMetadata` is typed by
 * the workspace's asset-metadata schema via `createAssetField`, with every
 * field optional: an asset uploaded and never edited stores `{}`, and nothing
 * fills a `.default()` at read time. It is `null` while the asset record is
 * still loading in the editor and when the asset is gone.
 */
export interface AssetMapSource<
  TCustomMetadata = Record<string, unknown>,
> extends Pick<
  AssetDeliveryRaw,
  'id' | 'kind' | 'mimeType' | 'width' | 'height' | 'altText' | 'caption'
> {
  /** What the author set on this one placement. */
  placement: Pick<AssetFieldValue, (typeof MAP_PLACEMENT_KEYS)[number]>
  /** The asset's metadata with this placement's `overridable` overrides applied. */
  customMetadata: Partial<TCustomMetadata> | null
}

/**
 * The resolved shape a component receives via `props.field.data`. `alt`,
 * `caption` and `meta` resolve (with fallbacks) via the resolver + `map`.
 */
export interface AssetDelivery<TMeta = Record<string, never>> {
  id: string
  kind: AssetKind
  mimeType: string | null
  width: number | null
  height: number | null
  thumbhash: string | null
  alt: string | null
  /** The placement's caption, else the one derived by the field's `map`, else the asset's; `null` when there is none or the placement hides it. */
  caption: string | null
  /** Default image URL; `null` for video/other. */
  src: string | null
  /** srcset entries (images only). */
  sources: AssetDeliverySource[]
  downloadUrl: string | null
  /** Whether this placement asked to be loaded eagerly at high priority. */
  priority: boolean
  /** Focal point as fractions of the delivered image, for `object-position`; null when none is set or smart delivery owns the framing. */
  focus: NormPoint | null
  /** Extra fields derived by the field's `map` function. */
  meta: TMeta
}

export type AssetMap<TMeta, TCustomMetadata = Record<string, unknown>> = (
  source: AssetMapSource<TCustomMetadata>,
) => {
  alt?: string | null
  caption?: string | null
  meta?: TMeta
}

/**
 * What the `blocks:asset` resolver returns per asset, before the field's `map`
 * projects `altText`/`customMetadata` into `alt`/`meta` via `descriptor.select`.
 */
export type AssetDeliveryRaw = Omit<
  AssetDelivery,
  'alt' | 'caption' | 'meta' | 'priority' | 'focus'
> & {
  altText: string | null
  /** The asset's own caption; `null` when it has none. */
  caption: string | null
  customMetadata: Record<string, unknown> | null
  /** The edit chain that produced this rendition set, echoed back for pairing. */
  transform: string | null
}
