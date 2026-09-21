import type { z } from 'zod'

import type { Anchor } from '#cms/assets/anchor.js'
import type { AssetKind } from '#cms/assets/delivery-config.js'
import type { AssetImageOptions } from '#cms/assets/image-options.js'
import type { NormPoint } from '#ui/image-editor/image-transform.js'

/** A workspace's custom asset-metadata schema, as passed to `createAssetField`. */
export type AssetMetadataSchema = z.ZodObject<z.ZodRawShape>

/**
 * The stored asset reference. `$asset` marks it for schema-less detection;
 * every other key describes this one placement. Dimensions, placeholder and
 * metadata live on the asset and are read at render time.
 */
export interface AssetFieldValue {
  /** Marker that identifies asset values inside content JSON, always `true`. */
  $asset: true
  /** Stable id of the referenced asset. */
  id: string
  /** Asset category, fixed at upload. */
  kind: AssetKind
  /** Alt text for this placement only. Beats the field's `map`, which beats the asset's own alt text. */
  alt?: string | null
  /** Caption for this placement only: `null` or absent inherits the field's `map` and then the asset's caption, `''` shows none, text replaces it. */
  caption?: string | null
  /** Marks an above-the-fold image, so delivery loads it eagerly at high priority. Images only. */
  priority?: boolean
  /** Crop, focal point and orientation for this placement only. Images only. */
  image?: AssetImageOptions | null
  /** Shows or hides the watermark for this placement only; `null` or absent follows the asset. Images only. */
  watermark?: boolean | null
  /** Where the watermark sits for this placement only, honoured inside the positions the server allows. Images only. */
  watermarkPosition?: Anchor | null
  /** Overrides of the field's `overridable` asset metadata keys for this placement only. Images only. */
  metadata?: AssetMetadataOverride | null
}

/** Per-placement overrides of asset metadata keys; a key that is not overridden is omitted. */
export type AssetMetadataOverride = Record<string, string | number>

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
  id: string
  /** What the author set on this one placement. */
  placement: Pick<AssetFieldValue, 'alt' | 'caption' | 'priority' | 'image'>
  altText: string | null
  /** The asset's own caption; `null` when it has none. */
  caption: string | null
  /** The asset's metadata with this placement's `overridable` overrides applied. */
  customMetadata: Partial<TCustomMetadata> | null
  width: number | null
  height: number | null
  kind: AssetKind
  mimeType: string | null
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
  /** The placement's caption, else the one derived by the field's `map`, else the asset's; `null` when there is none. */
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
  /** The asset's own caption. */
  caption: string | null
  customMetadata: Record<string, unknown> | null
  /** The edit chain that produced this rendition set, echoed back for pairing. */
  transform: string | null
}
