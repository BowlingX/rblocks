import { z } from 'zod'

import type { ImageField } from './prosemirror.js'
import type { ResolverInput } from './resolvers.js'
import type { ZodExternalField } from './type-utils.js'
import type {
  ArrayFieldMeta,
  BooleanFieldMeta,
  ColorBaseOptions,
  ColorFieldMeta,
  ColorLikeValue,
  ColorPreset,
  DateFieldMeta,
  DiscriminatedUnionFieldMeta,
  EnumBaseOptions,
  EnumFieldMeta,
  EnumOption,
  ExternalFieldMeta,
  ImageFieldMeta,
  JsonSchemaAnnotations,
  NumberFieldMeta,
  ObjectFieldMeta,
  RichTextFieldMeta,
  RichTextToolbarConfig,
  RichTextToolbarEntryFor,
  SingleBlockConfig,
  TextFieldMeta,
  UnionFieldMeta,
  ValidateRichTextToolbar,
} from './types.js'

import { proseMirrorNodeSchema, yjsRichTextHandler } from './prosemirror.js'
import { cms } from './registry.js'

function registerField<T extends z.ZodType, M extends JsonSchemaAnnotations>(
  schema: T,
  meta: M,
): T {
  const { label, description, ...registryMeta } = meta
  ;(schema as z.ZodType).register(cms, registryMeta)

  if (!label && !description) return schema
  const jsonMeta: Record<string, string> = {}
  if (label) jsonMeta['title'] = label
  if (description) jsonMeta['description'] = description
  return schema.meta(jsonMeta) as T
}

function colorField<const T extends ColorPreset>(
  options: ColorBaseOptions & {
    presets: readonly T[]
    presetsOnly: false
  },
): z.ZodType<ColorLikeValue>
function colorField<const T extends ColorPreset>(
  options: ColorBaseOptions & {
    presets: readonly T[]
    presetsOnly?: true
  },
): z.ZodEnum<{ [K in T['value']]: K }>
function colorField(options?: ColorBaseOptions): z.ZodType<ColorLikeValue>
function colorField(
  options?: ColorBaseOptions & {
    presets?: readonly ColorPreset[]
    presetsOnly?: boolean
  },
): z.ZodType {
  const presets: readonly ColorPreset[] = options?.presets ?? []
  const presetsOnly = presets.length > 0 && options?.presetsOnly !== false

  const colorMeta: ColorFieldMeta = {
    ...options,
    widget: 'color',
    presets,
    presetsOnly,
  }

  if (!presetsOnly) {
    return registerField(z.string(), colorMeta)
  }

  const [first, ...rest] = presets.map((p) => p.value)
  return registerField(z.enum([first!, ...rest]), colorMeta)
}

function enumField<const T extends EnumOption>(
  options: EnumBaseOptions & { options: readonly T[] },
): z.ZodEnum<{ [K in T['value']]: K }>
function enumField<const T extends string>(
  options: EnumBaseOptions & { options: readonly T[] },
): z.ZodEnum<{ [K in T]: K }>
function enumField(
  options: EnumBaseOptions & {
    options: readonly (string | EnumOption)[]
  },
): z.ZodType {
  // FIXME: Review this again
  const { options: rawOptions, ...rest } = options
  const entries = rawOptions.map((o) =>
    typeof o === 'string' ? { value: o, label: o } : o,
  )
  const hasLabels = rawOptions.some((o) => typeof o !== 'string')
  const enumNames = hasLabels ? entries.map((e) => e.label) : undefined

  const meta: EnumFieldMeta = {
    ...rest,
    enumNames,
  }

  return registerField(z.enum(entries.map((e) => e.value)), meta)
}

type ExternalFieldOptions = Omit<ExternalFieldMeta, 'widget' | 'resolver'>

function externalField<TInput extends z.ZodType, TData>(
  input: ResolverInput<TInput, TData>,
  meta?: ExternalFieldOptions,
): TInput & ZodExternalField<TData> {
  const schema = z.lazy(() => input.inputSchema) as unknown as TInput
  ;(schema as z.ZodType).register(cms, {
    ...meta,
    widget: 'external' as const,
    resolver: input.name,
  })
  return schema as TInput & ZodExternalField<TData>
}

/** Tuple-typed toolbar with a compile-time duplicate-family check. */
export function defineRichTextToolbar<
  S extends SingleBlockConfig | undefined = undefined,
  const T extends readonly RichTextToolbarEntryFor<S>[] =
    readonly RichTextToolbarEntryFor<S>[],
>(
  toolbar: T,
  ..._guard: ValidateRichTextToolbar<T> extends T
    ? []
    : [error: ValidateRichTextToolbar<T>]
): T {
  return toolbar
}

function formatField<T extends z.ZodType<string>>(create: () => T) {
  return (meta?: TextFieldMeta) => {
    const schema = create()
    return meta
      ? (registerField(schema as z.ZodType, meta) as unknown as T)
      : schema
  }
}

export const field = {
  string: (meta?: TextFieldMeta) =>
    meta ? registerField(z.string(), meta) : z.string(),

  email: formatField(() => z.email()),
  url: formatField(() => z.url()),
  uuid: formatField(() => z.uuid()),
  ipv4: formatField(() => z.ipv4()),
  ipv6: formatField(() => z.ipv6()),
  duration: formatField(() => z.iso.duration()),
  cuid: formatField(() => z.cuid()),
  cuid2: formatField(() => z.cuid2()),
  ulid: formatField(() => z.ulid()),
  base64: formatField(() => z.base64()),
  nanoid: formatField(() => z.nanoid()),

  number: (meta?: NumberFieldMeta) =>
    meta ? registerField(z.number(), meta) : z.number(),

  boolean: (meta?: BooleanFieldMeta) =>
    meta
      ? registerField(z.boolean().default(false), meta)
      : z.boolean().default(false),

  enum: enumField,

  object: <T extends z.ZodRawShape>(shape: T, meta?: ObjectFieldMeta) =>
    meta ? registerField(z.object(shape), meta) : z.object(shape),

  array: <T extends z.ZodType>(item: T, meta?: ArrayFieldMeta) =>
    meta ? registerField(z.array(item), meta) : z.array(item),

  richtext: <
    S extends SingleBlockConfig | undefined = undefined,
    const TB extends RichTextToolbarConfig<S> = 'auto',
  >(
    meta?: Omit<RichTextFieldMeta<S>, 'widget' | 'yjs' | 'toolbar'> & {
      toolbar?: TB
    },
    ..._guard: TB extends readonly unknown[]
      ? ValidateRichTextToolbar<TB> extends TB
        ? []
        : [error: ValidateRichTextToolbar<TB>]
      : []
  ) =>
    registerField(
      z.lazy(() => proseMirrorNodeSchema).default({ type: 'doc' }),
      {
        ...meta,
        widget: 'richtext' as const,
        yjs: yjsRichTextHandler,
      },
    ),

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
    registerField(z.string(), {
      ...meta,
      widget: 'date' as const,
    }),

  // TODO: Not yet used, needs widgets and implementation examples
  datetime: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    registerField(z.string(), {
      ...meta,
      widget: 'datetime' as const,
    }),

  external: externalField,

  union: <T extends readonly [z.ZodType, z.ZodType, ...z.ZodType[]]>(
    options: T,
    meta?: Omit<UnionFieldMeta, 'widget' | 'optionLabels'> & {
      optionLabels?: { [K in keyof T]: string }
    },
  ) => {
    const union = z.union(options)
    if (meta) {
      return registerField(union, meta)
    }
    return union
  },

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
      'discriminatorKey' | 'widget'
    >,
  ) => {
    const union = z.discriminatedUnion(key, options)
    return registerField(union, {
      ...meta,
      discriminatorKey: key,
    })
  },
}
