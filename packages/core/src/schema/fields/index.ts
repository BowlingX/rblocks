import { z } from 'zod'

import type {
  AssetKind,
  ImageDeliveryConfigInput,
} from '#cms/assets/delivery-config.js'

import { serializeImageDeliveryConfig } from '#cms/assets/delivery-config.js'

import type {
  ArrayFieldMeta,
  BooleanFieldMeta,
  DateFieldMeta,
  DiscriminatedUnionFieldMeta,
  ImageFieldMeta,
  NumberFieldMeta,
  ObjectFieldMeta,
  RichTextFieldMeta,
  RichTextToolbarConfig,
  SingleBlockConfig,
  TextFieldMeta,
  UnionFieldMeta,
  ValidateRichTextToolbar,
} from '../types.js'

import {
  proseMirrorNodeSchema,
  yjsRichTextHandler,
  type ImageField,
} from '../prosemirror.js'
import { colorField } from './color.js'
import { enumField } from './enum.js'
import { externalField } from './external.js'
import { formatField, registerField, withMeta } from './register.js'

type StringKeyOf<T> = Extract<
  { [K in keyof T]-?: NonNullable<T[K]> extends string ? K : never }[keyof T],
  string
>

type ArrayItemKey<T extends z.ZodType> =
  NonNullable<z.infer<T>> extends Record<string, unknown>
    ? StringKeyOf<NonNullable<z.infer<T>>>
    : never

export const field = {
  string: (meta?: TextFieldMeta) => withMeta(z.string(), meta),

  password: (meta: Omit<TextFieldMeta, 'widget'> = {}) =>
    registerField(z.string(), { ...meta, widget: 'password' as const }),

  email: formatField(() => z.email()),
  url: formatField(() => z.url()),
  httpUrl: formatField(() => z.httpUrl()),
  uuid: formatField(() => z.uuid()),
  ipv4: formatField(() => z.ipv4()),
  ipv6: formatField(() => z.ipv6()),
  duration: formatField(() => z.iso.duration()),
  cuid: formatField(() => z.cuid()),
  cuid2: formatField(() => z.cuid2()),
  ulid: formatField(() => z.ulid()),
  base64: formatField(() => z.base64()),
  base64url: formatField(() => z.base64url()),
  nanoid: formatField(() => z.nanoid()),

  number: (meta?: NumberFieldMeta) => withMeta(z.number(), meta),

  boolean: (meta?: BooleanFieldMeta) =>
    withMeta(z.boolean().default(false), meta),

  enum: enumField,

  object: <T extends z.ZodRawShape>(shape: T, meta?: ObjectFieldMeta) =>
    withMeta(z.object(shape), meta),

  array: <T extends z.ZodType>(
    item: T,
    meta?: ArrayFieldMeta<ArrayItemKey<T>>,
  ) => withMeta(z.array(item), meta),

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
       */
      assets?: {
        accept?: AssetKind[]
        image?: ImageDeliveryConfigInput
        /** Offer per-placement crop, focal point and orientation. Defaults to `true`. */
        imageEdit?: boolean
      }
    },
    ..._guard: TF extends readonly unknown[]
      ? ValidateRichTextToolbar<TF> extends TF
        ? []
        : [error: ValidateRichTextToolbar<TF>]
      : []
  ) => {
    const { assets, ...rest } = meta ?? {}
    return registerField(
      z.lazy(() => proseMirrorNodeSchema).default({ type: 'doc' }),
      {
        ...rest,
        widget: 'richtext' as const,
        yjs: yjsRichTextHandler,
        assets: assets && {
          ...assets,
          image: serializeImageDeliveryConfig(assets.image),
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
  date: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    registerField(z.iso.date(), {
      ...meta,
      widget: 'date' as const,
    }),

  // Accept both `Z` UTC and `+HH:MM` offset forms — Postgraphile's Datetime
  // scalar serialises `timestamptz` with an offset, not a trailing Z.
  datetime: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    registerField(z.iso.datetime({ offset: true }), {
      ...meta,
      widget: 'datetime' as const,
    }),

  external: externalField,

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
