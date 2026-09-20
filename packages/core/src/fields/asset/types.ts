import type { z } from 'zod'

import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { AssetImageOptions } from '#cms/assets/image-options.js'
import type { NormPoint } from '#ui/image-editor/image-transform.js'

/** A workspace's custom asset-metadata schema, as passed to `createAssetField`. */
export type AssetMetadataSchema = z.ZodObject<z.ZodRawShape>

/**
 * The stored asset reference. `$asset` marks it for schema-less detection
 * (usage scans, future invalidation); `width`/`height`/`thumbhash` are immutable
 * snapshots that let the value render layout-stable with no query. `alt`,
 * `priority` and `image` describe this one placement, not the asset.
 */
export interface AssetFieldValue {
  /** Marker that identifies asset values inside content JSON, always `true`. */
  $asset: true
  /** Stable id of the referenced asset. */
  id: string
  /** Asset category, fixed at upload. */
  kind: AssetKind
  /** Intrinsic width in px (images/videos), snapshot from selection time. */
  width?: number | null
  /** Intrinsic height in px (images/videos), snapshot from selection time. */
  height?: number | null
  /** ThumbHash placeholder, snapshot from selection time. */
  thumbhash?: string | null
  /** Alt text for this placement only. Beats the field's `map`, which beats the asset's own alt text. */
  alt?: string | null
  /** Marks an above-the-fold image, so delivery loads it eagerly at high priority. Images only. */
  priority?: boolean
  /** Crop, focal point and orientation for this placement only. Images only. */
  image?: AssetImageOptions | null
}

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
export interface AssetMapSource<TCustomMetadata = Record<string, unknown>> {
  altText: string | null
  customMetadata: Partial<TCustomMetadata> | null
  width: number | null
  height: number | null
  kind: AssetKind
  mimeType: string | null
}

/**
 * The resolved shape a component receives via `props.field.data`. Layout data
 * comes from the marker instantly; `alt`/`meta` resolve (with fallbacks) via the
 * resolver + `map`.
 */
export interface AssetDelivery<TMeta = Record<string, never>> {
  id: string
  kind: AssetKind
  mimeType: string | null
  width: number | null
  height: number | null
  thumbhash: string | null
  alt: string | null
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
  meta?: TMeta
}

/**
 * What the `blocks:asset` resolver returns per asset, before the field's `map`
 * projects `altText`/`customMetadata` into `alt`/`meta` via `descriptor.select`.
 */
export type AssetDeliveryRaw = Omit<
  AssetDelivery,
  'alt' | 'meta' | 'priority' | 'focus'
> & {
  altText: string | null
  customMetadata: Record<string, unknown> | null
  /** The edit chain that produced this rendition set, echoed back for pairing. */
  transform: string | null
}
