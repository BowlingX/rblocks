import { z } from 'zod'
import type { ImageField } from './prosemirror'
import { proseMirrorNodeSchema, yjsRichTextHandler } from './prosemirror'
import { cms } from './registry'
import type { ResolverInput } from './resolvers'
import type { ZodExternalField } from './type-utils'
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
  NumberFieldMeta,
  ObjectFieldMeta,
  RichTextFieldMeta,
  TextFieldMeta,
  UnionFieldMeta,
} from './types'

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
    return z.string().register(cms, colorMeta)
  }

  const [first, ...rest] = presets.map((p) => p.value)
  return z.enum([first, ...rest]).register(cms, colorMeta)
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

  return z.enum(entries.map((e) => e.value)).register(cms, meta)
}

type ExternalFieldOptions = Omit<ExternalFieldMeta, 'widget' | 'resolver'>

function externalField<TInputShape extends z.ZodRawShape, TData>(
  input: ResolverInput<TInputShape, TData>,
  meta?: ExternalFieldOptions,
): z.ZodObject<TInputShape> & ZodExternalField<TData> {
  const inputSchema = z.object(input.inputShape)
  inputSchema.register(cms, {
    ...meta,
    widget: 'external' as const,
    resolver: input.name,
  })
  return inputSchema as z.ZodObject<TInputShape> & ZodExternalField<TData>
}

function formatField<T extends z.ZodType<string>>(create: () => T) {
  return (meta?: TextFieldMeta) => {
    const schema = create()
    return meta
      ? ((schema as z.ZodTypeAny).register(cms, meta) as unknown as T)
      : schema
  }
}

export const field = {
  string: (meta?: TextFieldMeta) =>
    meta ? z.string().register(cms, meta) : z.string(),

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
    meta ? z.number().register(cms, meta) : z.number(),

  boolean: (meta?: BooleanFieldMeta) =>
    meta
      ? z.boolean().default(false).register(cms, meta)
      : z.boolean().default(false),

  enum: enumField,

  object: <T extends z.ZodRawShape>(shape: T, meta?: ObjectFieldMeta) =>
    meta ? z.object(shape).register(cms, meta) : z.object(shape),

  array: <T extends z.ZodTypeAny>(item: T, meta?: ArrayFieldMeta) =>
    meta ? z.array(item).register(cms, meta) : z.array(item),

  richtext: (meta?: Omit<RichTextFieldMeta, 'widget' | 'yjs'>) =>
    z
      .lazy(() => proseMirrorNodeSchema)
      .register(cms, {
        ...meta,
        widget: 'richtext',
        yjs: yjsRichTextHandler,
      })
      .default({ type: 'doc' }),

  color: colorField,

  // TODO: Not yet used, needs widgets and implementation examples
  image: (meta?: Omit<ImageFieldMeta, 'widget'>) =>
    z
      .custom<ImageField>(() => true)
      .register(cms, {
        ...meta,
        widget: 'image',
      }),

  // TODO: Not yet used, needs widgets and implementation examples
  date: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    z.string().register(cms, {
      ...meta,
      widget: 'date',
    }),

  // TODO: Not yet used, needs widgets and implementation examples
  datetime: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    z.string().register(cms, {
      ...meta,
      widget: 'datetime',
    }),

  external: externalField,

  union: <T extends readonly [z.ZodTypeAny, z.ZodTypeAny, ...z.ZodTypeAny[]]>(
    options: T,
    meta?: Omit<UnionFieldMeta, 'widget' | 'optionLabels'> & {
      optionLabels?: { [K in keyof T]: string }
    },
  ) => {
    const union = z.union(options)
    if (meta) {
      ;(union as z.ZodTypeAny).register(cms, meta)
    }
    return union
  },

  discriminatedUnion: <
    K extends string,
    T extends [
      z.ZodObject<Record<K, z.ZodLiteral<string>> & z.ZodRawShape>,
      ...z.ZodObject<Record<K, z.ZodLiteral<string>> & z.ZodRawShape>[],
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
    ;(union as z.ZodTypeAny).register(cms, {
      ...meta,
      discriminatorKey: key,
    })
    return union
  },
}
