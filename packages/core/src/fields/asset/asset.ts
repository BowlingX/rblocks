import { z } from 'zod'

import type {
  AssetDeliveryConfig,
  AssetKind,
  ImageDeliveryConfigInput,
} from '#cms/assets/delivery-config.js'
import type {
  AssetOverridesMeta,
  AssetPlacement,
  ExternalRefetchMode,
  ZodExternalField,
} from '#schema'

import { ANCHORS } from '#cms/assets/anchor.js'
import { serializeImageDeliveryConfig } from '#cms/assets/delivery-config.js'
import { assetImageOptionsSchema } from '#cms/assets/image-options-schema.js'
import { registerCmsMeta } from '#schema'
import { uuidSchema } from '#utils/uuid'

import type {
  AssetDelivery,
  AssetFieldValue,
  AssetMap,
  AssetMetadataSchema,
} from './types.js'

import {
  ASSET_ALT_MAX_LENGTH,
  ASSET_CAPTION_MAX_LENGTH,
  ASSET_CONTROL_NAME,
  ASSET_FIELD_MAX_ITEMS,
  ASSET_LIST_CONTROL_NAME,
  ASSET_REFERENCE_SCHEMA_ID,
  ASSET_RESOLVER_NAME,
} from './control-names.js'
import {
  assetMetadataOverrideSchema,
  type OverridableKey,
  pickOverridable,
} from './overrides.js'
import { makeAssetSelect } from './select.js'

/** The settings `asset()` and `field.richtext({ assets })` share, bundled by `asset.placement()`. */
export interface AssetPlacementOptions<
  TMeta = Record<string, never>,
  TCustomMetadata = Record<string, unknown>,
  TKey extends string = never,
> {
  /** Restrict which asset kinds may be selected. Enforced in the picker and by validation. */
  accept?: AssetKind[]
  /** Image delivery: responsive `widths` plus raw imgproxy `transform` options, e.g. built with `imgproxyTransform()`. */
  image?: ImageDeliveryConfigInput
  /** Offer per-placement crop, focal point and orientation. Defaults to `true`; `false` also rejects a stored `image`. */
  imageEdit?: boolean
  /** Offer a caption for this placement that replaces the one from `map`. A richtext `figure` implies it. */
  caption?: boolean
  /** Asset metadata keys an author may override per placement (images only); `map` receives the overridden values. */
  overridable?: readonly TKey[]
  /** Derive `alt`, `caption` and the typed `meta` slot from the asset record (incl. custom metadata). */
  map?: AssetMap<TMeta, TCustomMetadata>
}

export interface AssetFieldOptions<
  TMeta = Record<string, never>,
  TCustomMetadata = Record<string, unknown>,
  TKey extends string = never,
> extends AssetPlacementOptions<TMeta, TCustomMetadata, TKey> {
  label?: string
  description?: string
  placeholder?: string
  /** Where the label is placed relative to the control. Defaults to `'top'` for asset fields. */
  labelPosition?: 'side' | 'top'
  /** Settings from `asset.placement()`; options given beside it win. */
  placement?: AssetPlacement<TMeta>
  /**
   * When to re-resolve in the editor. Defaults to `'always'` so a newly picked
   * asset syncs automatically; pass `'initial'` for a manual-refresh indicator.
   */
  refetch?: ExternalRefetchMode
}

export type AssetListFieldOptions<
  TMeta = Record<string, never>,
  TCustomMetadata = Record<string, unknown>,
  TKey extends string = never,
> = AssetFieldOptions<TMeta, TCustomMetadata, TKey> & {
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
    alt: z.string().max(ASSET_ALT_MAX_LENGTH).nullish(),
    caption: z.string().max(ASSET_CAPTION_MAX_LENGTH).nullish(),
    priority: z.boolean().optional(),
    image: assetImageOptionsSchema.nullish(),
    watermark: z.boolean().nullish(),
    watermarkPosition: z.enum(ANCHORS).nullish(),
    metadata: assetMetadataOverrideSchema.nullish(),
  })
  .refine(
    (value) =>
      value.kind === 'image' ||
      (value.priority === undefined &&
        value.image == null &&
        value.watermark == null &&
        value.watermarkPosition == null &&
        value.metadata == null),
    {
      error:
        '`priority`, `image`, `watermark`, `watermarkPosition` and `metadata` apply to images only.',
    },
  )
  .meta({ id: ASSET_REFERENCE_SCHEMA_ID })

interface PlacementCheck {
  test: (value: AssetFieldValue) => boolean
  error: string
}

function placementChecks(
  accept: AssetKind[] | undefined,
  imageEdit: boolean | undefined,
  overrides: AssetOverridesMeta | undefined,
) {
  const allowed = new Set(accept)
  const checks: (PlacementCheck | false)[] = [
    allowed.size > 0 && {
      test: (v) => allowed.has(v.kind),
      error: 'This asset type is not allowed here.',
    },
    imageEdit === false && {
      test: (v) => v.image == null,
      error: 'This field does not allow per-placement image edits.',
    },
    {
      test: (v) =>
        v.metadata == null ||
        overrides?.schema.safeParse(v.metadata).success === true,
      error: overrides
        ? `\`metadata\` may only override: ${overrides.keys.join(', ')}.`
        : 'This field does not allow per-placement metadata overrides.',
    },
  ]
  return checks.filter((check) => check !== false)
}

function reportFailed(
  checks: PlacementCheck[],
  value: AssetFieldValue,
  context: z.RefinementCtx,
  path: number[] = [],
) {
  for (const { test, error } of checks) {
    if (!test(value)) context.addIssue({ code: 'custom', message: error, path })
  }
}

// One refinement: a second chained one makes zod inline the whole object beside the shared `$ref`.
function checkedValue(checks: PlacementCheck[]) {
  return assetValueSchema.superRefine((value, context) =>
    reportFailed(checks, value, context),
  )
}

// On the array, because a refined element is a clone the form's JSON Schema
// would list as a definition of its own beside the shared one.
function checkedList(checks: PlacementCheck[], cap: number) {
  return z
    .array(assetValueSchema)
    .max(cap)
    .superRefine((items, context) => {
      for (const [index, item] of items.entries()) {
        reportFailed(checks, item, context, [index])
      }
    })
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
      { error: 'Each asset may be selected only once.' },
    )
    .default([])
}

type ErasedFieldOptions = AssetListFieldOptions<unknown, never, string> & {
  multiple?: boolean
}

function overridesOf(
  overridable: readonly string[] | undefined,
  placement: AssetPlacement | undefined,
  schema: AssetMetadataSchema | undefined,
) {
  if (!overridable) return placement?.overrides
  if (!schema) {
    throw new Error('`overridable` needs `createAssetField(schema)`.')
  }
  return pickOverridable(schema, overridable)
}

function assetField(
  options: ErasedFieldOptions = {},
  metadataSchema?: AssetMetadataSchema,
): z.ZodType {
  const {
    multiple,
    maxItems,
    refetch,
    label,
    description,
    placeholder,
    labelPosition,
    placement,
    ...own
  } = options
  const { accept, image, imageEdit, caption, overridable, map } = {
    ...placement,
    ...own,
  }
  const overrides = overridesOf(overridable, placement, metadataSchema)

  const checks = placementChecks(accept, imageEdit, overrides)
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
    select: makeAssetSelect(map as AssetMap<unknown> | undefined, overrides),
    overrides,
  }
  const controlOptions = {
    accept,
    imageEdit,
    caption,
    overrides: overrides && { keys: overrides.keys },
  }

  if (multiple) {
    const cap = Math.min(
      maxItems ?? ASSET_FIELD_MAX_ITEMS,
      ASSET_FIELD_MAX_ITEMS,
    )
    return registerCmsMeta(checkedList(checks, cap), {
      ...commonMeta,
      control: {
        name: ASSET_LIST_CONTROL_NAME,
        options: { ...controlOptions, maxItems: cap },
      },
    }) as unknown as z.ZodType
  }

  const schema = checkedValue(checks).nullable().default(null)
  return registerCmsMeta(schema, {
    ...commonMeta,
    control: { name: ASSET_CONTROL_NAME, options: controlOptions },
  }) as unknown as z.ZodType
}

export interface AssetFieldBuilder<
  TCustomMetadata,
  TKey extends string = never,
> {
  <TMeta = Record<string, never>>(
    options?: AssetFieldOptions<TMeta, TCustomMetadata, TKey> & {
      multiple?: false
    },
  ): ZodSingleAssetField<AssetDelivery<TMeta>>
  <TMeta = Record<string, never>>(
    options: AssetListFieldOptions<TMeta, TCustomMetadata, TKey> & {
      multiple: true
    },
  ): ZodMultiAssetField<AssetDelivery<TMeta>>
  /** Bundles delivery settings and `map` for reuse across `asset()` and `field.richtext({ assets })`. */
  placement<TMeta = Record<string, never>>(
    options: AssetPlacementOptions<TMeta, TCustomMetadata, TKey>,
  ): AssetPlacement<TMeta>
}

function toPlacement(
  {
    image,
    overridable,
    ...rest
  }: AssetPlacementOptions<unknown, never, string>,
  metadataSchema?: AssetMetadataSchema,
) {
  return {
    ...rest,
    image: serializeImageDeliveryConfig(image),
    overrides: overridesOf(overridable, undefined, metadataSchema),
  }
}

function createBuilder<TCustomMetadata, TKey extends string = never>(
  metadataSchema?: AssetMetadataSchema,
) {
  return Object.assign(
    (options?: ErasedFieldOptions) => assetField(options, metadataSchema),
    {
      placement: (options: AssetPlacementOptions<unknown, never, string>) =>
        toPlacement(options, metadataSchema),
    },
  ) as unknown as AssetFieldBuilder<TCustomMetadata, TKey>
}

/**
 * A reference to one or many assets from the gallery. Stores the `$asset` marker
 * (`{ $asset, id, kind }` plus per-placement keys) and resolves to secret-free
 * delivery data (`AssetDelivery`): auth-gated proxy URLs in the editor, signed
 * imgproxy URLs in static render.
 */
export const asset = createBuilder<Record<string, unknown>>()

/**
 * Binds `asset()` to the workspace's asset-metadata schema so every field's
 * `map` receives a typed `customMetadata`. Pass the same schema to
 * `<Main assetMetadataSchema={…}>` so the asset edit form matches.
 */
export function createAssetField<TSchema extends AssetMetadataSchema>(
  metadataSchema: TSchema,
) {
  return createBuilder<z.infer<TSchema>, OverridableKey<TSchema['shape']>>(
    metadataSchema,
  )
}
