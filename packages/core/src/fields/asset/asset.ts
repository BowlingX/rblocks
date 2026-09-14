import { z } from 'zod'

import type {
  AssetDeliveryConfig,
  AssetKind,
  ImageDeliveryConfigInput,
} from '#cms/assets/delivery-config.js'
import type { ExternalRefetchMode, ZodExternalField } from '#schema'

import { serializeImageDeliveryConfig } from '#cms/assets/delivery-config.js'
import { assetImageOptionsSchema } from '#cms/assets/image-options-schema.js'
import { registerCmsMeta } from '#schema'
import { uuidSchema } from '#utils/uuid'

import type { AssetDelivery, AssetFieldValue, AssetMap } from './types.js'

import {
  ASSET_ALT_MAX_LENGTH,
  ASSET_CONTROL_NAME,
  ASSET_FIELD_MAX_ITEMS,
  ASSET_LIST_CONTROL_NAME,
  ASSET_REFERENCE_SCHEMA_ID,
  ASSET_RESOLVER_NAME,
} from './control-names.js'
import { makeAssetSelect } from './select.js'

export interface AssetFieldOptions<
  TMeta = Record<string, never>,
  TCustomMetadata = Record<string, unknown>,
> {
  label?: string
  description?: string
  placeholder?: string
  /** Where the label is placed relative to the control. Defaults to `'top'` for asset fields. */
  labelPosition?: 'side' | 'top'
  /** Restrict which asset kinds may be selected. Enforced in the picker and by validation. */
  accept?: AssetKind[]
  /** Image delivery: responsive `widths` plus raw imgproxy `transform` options, e.g. built with `imgproxyTransform()`. */
  image?: ImageDeliveryConfigInput
  /** Offer per-placement crop, focal point and orientation. Defaults to `true`; `false` also rejects a stored `image`. */
  imageEdit?: boolean
  /**
   * When to re-resolve in the editor. Defaults to `'always'` so a newly picked
   * asset syncs automatically; pass `'initial'` for a manual-refresh indicator.
   */
  refetch?: ExternalRefetchMode
  /** Derive `alt` and the typed `meta` slot from the asset record (incl. custom metadata). */
  map?: AssetMap<TMeta, TCustomMetadata>
}

export type AssetListFieldOptions<
  TMeta = Record<string, never>,
  TCustomMetadata = Record<string, unknown>,
> = AssetFieldOptions<TMeta, TCustomMetadata> & {
  /** Hard cap on selected assets (bounded by `ASSET_FIELD_MAX_ITEMS`). */
  maxItems?: number
}

/**
 * Single asset field type. The external phantom sits inside the
 * nullable+default wrapper so `PropsOf` yields `ExternalField<TData> | null`
 * (the value is `null` until an asset is picked).
 */
export type ZodSingleAssetField<TData> = z.ZodDefault<
  z.ZodNullable<z.ZodType<AssetFieldValue> & ZodExternalField<TData>>
>

export type ZodMultiAssetField<TData> = z.ZodType<AssetFieldValue[]> &
  ZodExternalField<TData[]>

export const assetKindSchema = z.enum(['image', 'video', 'other'])

// Flat, not a discriminated union: RJSF renders the interior of a `oneOf` even
// behind a custom control, putting a second field in every asset picker.
const assetValueSchema = z
  .object({
    $asset: z.literal(true),
    id: uuidSchema,
    kind: assetKindSchema,
    width: z.number().nullish(),
    height: z.number().nullish(),
    thumbhash: z.string().nullish(),
    alt: z.string().max(ASSET_ALT_MAX_LENGTH).nullish(),
    priority: z.boolean().optional(),
    image: assetImageOptionsSchema.nullish(),
  })
  .refine(
    (value) =>
      value.kind === 'image' ||
      (value.priority === undefined && value.image == null),
    { error: '`priority` and `image` apply to images only.' },
  )
  .meta({ id: ASSET_REFERENCE_SCHEMA_ID })

function acceptRefine<T extends z.ZodType<AssetFieldValue>>(
  schema: T,
  accept: AssetKind[] | undefined,
): z.ZodType<AssetFieldValue> {
  if (!accept?.length) return schema
  const allowed = new Set(accept)
  return schema.refine((v) => allowed.has(v.kind), {
    error: 'This asset type is not allowed here.',
  })
}

function imageEditRefine<T extends z.ZodType<AssetFieldValue>>(
  schema: T,
  imageEdit: boolean | undefined,
): z.ZodType<AssetFieldValue> {
  if (imageEdit !== false) return schema
  return schema.refine((v) => v.image == null, {
    error: 'This field does not allow per-placement image edits.',
  })
}

/**
 * A reference to one or many assets from the gallery. Stores the `$asset` marker
 * (`{ $asset, id, kind, width, height, thumbhash }`) and resolves to secret-free
 * delivery data (`AssetDelivery`) — auth-gated proxy URLs in the editor, signed
 * imgproxy URLs in static render.
 */
export function asset<TMeta = Record<string, never>>(
  options?: AssetFieldOptions<TMeta> & { multiple?: false },
): ZodSingleAssetField<AssetDelivery<TMeta>>
export function asset<TMeta = Record<string, never>>(
  options: AssetListFieldOptions<TMeta> & { multiple: true },
): ZodMultiAssetField<AssetDelivery<TMeta>>
export function asset<TMeta = Record<string, never>>(
  options: AssetListFieldOptions<TMeta> & { multiple?: boolean } = {},
): z.ZodType {
  const {
    multiple,
    maxItems,
    accept,
    image,
    imageEdit,
    refetch,
    map,
    label,
    description,
    placeholder,
    labelPosition,
  } = options

  const value = imageEditRefine(
    acceptRefine(assetValueSchema, accept),
    imageEdit,
  )
  const resolverConfig: AssetDeliveryConfig = {
    image: serializeImageDeliveryConfig(image),
  }
  const commonMeta = {
    label,
    description,
    placeholder,
    labelPosition: labelPosition ?? 'top',
    widget: 'external' as const,
    resolver: ASSET_RESOLVER_NAME,
    refetch: refetch ?? 'always',
    resolverConfig,
    select: makeAssetSelect(map as AssetMap<unknown> | undefined),
  }

  if (multiple) {
    const cap = Math.min(
      maxItems ?? ASSET_FIELD_MAX_ITEMS,
      ASSET_FIELD_MAX_ITEMS,
    )
    const schema = z
      .array(value)
      .max(cap)
      .refine(
        (items) => new Set(items.map((item) => item.id)).size === items.length,
        { error: 'Each asset may be selected only once.' },
      )
      .default([])
    return registerCmsMeta(schema, {
      ...commonMeta,
      control: {
        name: ASSET_LIST_CONTROL_NAME,
        options: { accept, maxItems: cap, imageEdit },
      },
    }) as unknown as z.ZodType
  }

  const schema = value.nullable().default(null)
  return registerCmsMeta(schema, {
    ...commonMeta,
    control: { name: ASSET_CONTROL_NAME, options: { accept, imageEdit } },
  }) as unknown as z.ZodType
}

export interface AssetFieldBuilder<TCustomMetadata> {
  <TMeta = Record<string, never>>(
    options?: AssetFieldOptions<TMeta, TCustomMetadata> & { multiple?: false },
  ): ZodSingleAssetField<AssetDelivery<TMeta>>
  <TMeta = Record<string, never>>(
    options: AssetListFieldOptions<TMeta, TCustomMetadata> & { multiple: true },
  ): ZodMultiAssetField<AssetDelivery<TMeta>>
}

/**
 * Binds `asset()` to the workspace's asset-metadata schema so every field's
 * `map` receives a typed `customMetadata` (all fields optional — stored
 * metadata may predate the schema). Pass the same schema to
 * `<Main assetMetadataSchema={…}>` so the asset edit form matches.
 */
export function createAssetField<TSchema extends z.ZodObject<z.ZodRawShape>>(
  _metadataSchema: TSchema,
): AssetFieldBuilder<z.infer<TSchema>> {
  return asset as AssetFieldBuilder<z.infer<TSchema>>
}
