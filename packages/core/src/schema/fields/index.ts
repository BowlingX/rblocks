import * as z from 'zod'

import { serializeImageDeliveryConfig } from '#cms/assets/delivery-config.js'

import type { IndexFlag, WithIndex } from '../indexed.js'
import type { StringKeyOf } from '../type-utils.js'
import type {
  ArrayFieldMeta,
  AssetPlacement,
  BooleanFieldMeta,
  DateFieldMeta,
  DiscriminatedUnionFieldMeta,
  ImageFieldMeta,
  NumberFieldMeta,
  ObjectFieldMeta,
  RichTextAssetsInput,
  RichTextFieldMeta,
  RichTextToolbarConfig,
  SingleBlockConfig,
  TextFieldMeta,
  UnionFieldMeta,
  ValidateRichTextToolbar,
} from '../types.js'

import { proseMirrorNodeSchema, type ImageField } from '../prosemirror.js'
import { colorField } from './color.js'
import { enumField } from './enum.js'
import { externalField } from './external.js'
import { lookupField } from './lookup.js'
import {
  formatField,
  indexedField,
  registerField,
  withMeta,
} from './register.js'

type ArrayItemKey<T extends z.ZodType> =
  NonNullable<z.infer<T>> extends Record<string, unknown>
    ? StringKeyOf<NonNullable<z.infer<T>>>
    : never

export const field = {
  string: <const TIndex extends IndexFlag = undefined>(
    meta?: WithIndex<TextFieldMeta, TIndex>,
  ) => indexedField(z.string(), meta),

  password: (meta: Omit<TextFieldMeta, 'widget' | 'search' | 'index'> = {}) =>
    registerField(z.string(), { ...meta, widget: 'password' as const }),

  email: formatField(z.email),
  url: formatField(z.url),
  httpUrl: formatField(z.httpUrl),
  uuid: formatField(z.uuid),
  ipv4: formatField(z.ipv4),
  ipv6: formatField(z.ipv6),
  duration: formatField(z.iso.duration),
  cuid: formatField(z.cuid),
  cuid2: formatField(z.cuid2),
  ulid: formatField(z.ulid),
  base64: formatField(z.base64),
  base64url: formatField(z.base64url),
  nanoid: formatField(z.nanoid),

  number: <const TIndex extends IndexFlag = undefined>(
    meta?: WithIndex<NumberFieldMeta, TIndex>,
  ) => indexedField(z.number(), meta),

  boolean: <const TIndex extends IndexFlag = undefined>(
    meta?: WithIndex<BooleanFieldMeta, TIndex>,
  ) => indexedField(z.boolean().default(false), meta),

  enum: enumField,

  object: <T extends z.ZodRawShape>(shape: T, meta?: ObjectFieldMeta) =>
    withMeta(z.object(shape), meta),

  array: <T extends z.ZodType>(
    item: T,
    meta?: ArrayFieldMeta<ArrayItemKey<T>>,
  ) => withMeta(z.array(item), meta),

  /** Entries with free-form keys editors name themselves, each holding a `value`, e.g. request headers. */
  record: <T extends z.ZodType>(value: T, meta?: ObjectFieldMeta) =>
    withMeta(z.record(z.string(), value), meta),

  richtext: <
    S extends SingleBlockConfig | undefined = undefined,
    const TF extends RichTextToolbarConfig<S> = 'auto',
  >(
    meta?: Omit<
      RichTextFieldMeta<S>,
      'widget' | 'yjs' | 'features' | 'assets'
    > & {
      features?: TF
      /**
       * Enables inserting gallery assets as block nodes. Restrict kinds via
       * `accept`; `image` configures delivery (responsive `widths` plus raw
       * imgproxy `transform` options, e.g. built with `imgproxyTransform()`).
       * Pass an `asset.placement()` to also derive `alt` and `caption` via `map`.
       */
      assets?: RichTextAssetsInput | AssetPlacement
      /** Wraps every asset in a `<figure>` with a `<figcaption>` fed by the placement's `map`. */
      figure?: boolean
    },
    ..._guard: TF extends readonly unknown[]
      ? ValidateRichTextToolbar<TF> extends TF
        ? []
        : [error: ValidateRichTextToolbar<TF>]
      : []
  ) => {
    const { assets, figure, ...rest } = meta ?? {}
    return registerField(
      z.lazy(() => proseMirrorNodeSchema).default({ type: 'doc' }),
      {
        ...rest,
        widget: 'richtext' as const,
        yjs: 'xmlFragment' as const,
        assets: assets && {
          ...assets,
          image: serializeImageDeliveryConfig(assets.image),
          figure,
        },
      },
    )
  },

  color: colorField,

  // TODO: Not yet used, needs widgets and implementation examples
  image: (meta?: Omit<ImageFieldMeta, 'widget'>) =>
    registerField(
      z.custom<ImageField>(() => true),
      {
        ...meta,
        widget: 'image' as const,
      },
    ),

  // TODO: Not yet used, needs widgets and implementation examples
  date: <const TIndex extends IndexFlag = undefined>(
    meta?: WithIndex<Omit<DateFieldMeta, 'widget'>, TIndex>,
  ) => {
    const dateMeta = { ...meta, widget: 'date' as const }
    return indexedField<z.ZodISODate, TIndex, string | Date>(
      z.iso.date(),
      dateMeta,
    )
  },

  // Accept both `Z` UTC and `+HH:MM` offset forms — Postgraphile's Datetime
  // scalar serialises `timestamptz` with an offset, not a trailing Z.
  datetime: <const TIndex extends IndexFlag = undefined>(
    meta?: WithIndex<Omit<DateFieldMeta, 'widget'>, TIndex>,
  ) => {
    const datetimeMeta = { ...meta, widget: 'datetime' as const }
    return indexedField<z.ZodISODateTime, TIndex, string | Date>(
      z.iso.datetime({ offset: true }),
      datetimeMeta,
    )
  },

  external: externalField,

  lookup: lookupField,

  union: <T extends readonly [z.ZodType, z.ZodType, ...z.ZodType[]]>(
    options: T,
    meta?: Omit<UnionFieldMeta, 'widget' | 'optionLabels'> & {
      optionLabels?: { [K in keyof T]: string }
    },
  ) => withMeta(z.union(options), meta),

  discriminatedUnion: <
    K extends string,
    T extends [
      z.ZodObject<
        Record<K, z.ZodLiteral<string | number | boolean>> & z.ZodRawShape
      >,
      ...z.ZodObject<
        Record<K, z.ZodLiteral<string | number | boolean>> & z.ZodRawShape
      >[],
    ],
  >(
    key: K,
    options: T,
    meta?: Omit<
      DiscriminatedUnionFieldMeta<
        z.infer<T[number]>[K & keyof z.infer<T[number]>] & string
      >,
      'discriminatorKey'
    >,
  ) => {
    const union = z.discriminatedUnion(key, options)
    return registerField(union, {
      ...meta,
      discriminatorKey: key,
    })
  },
}
