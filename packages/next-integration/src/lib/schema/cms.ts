import type { ReactNode } from 'react'
import * as Y from 'yjs'
import { z } from 'zod'
import type {
  ColorLikeValue,
  ColorPreset,
} from '@/lib/components/ui/form/color-picker/preset-colors'

export interface YjsFieldHandler<TYjsType = unknown> {
  /** Create the Y.js structure for this field */
  init: () => TYjsType
  /** Check if a Y.js value matches this field type */
  isMatch: (value: unknown) => value is TYjsType
}

interface BaseFieldMeta {
  label?: string
  description?: string
  placeholder?: string
  /** Optional Y.js-specific initialization and handling */
  yjs?: YjsFieldHandler
}

interface TextFieldMeta extends BaseFieldMeta {
  widget?: 'text' | 'textarea'
  maxLength?: number
}

interface NumberFieldMeta extends BaseFieldMeta {
  widget?: 'number' | 'slider' | 'range'
  min?: number
  max?: number
  step?: number
}

interface BooleanFieldMeta extends BaseFieldMeta {
  widget?: 'checkbox' | 'switch'
}

export interface EnumOption<T extends string = string> {
  readonly value: T
  readonly label: string
}

interface EnumFieldMeta extends BaseFieldMeta {
  widget?: 'select' | 'radio' | 'segmented'
  enumNames?: string[]
}

type EnumBaseOptions = Omit<EnumFieldMeta, 'enumNames'>

interface ColorFieldMeta extends BaseFieldMeta {
  widget: 'color'
  presets: readonly ColorPreset[]
  presetsOnly?: boolean
  format?: 'hex' | 'rgb' | 'hsl'
}

type ColorBaseOptions = Omit<
  ColorFieldMeta,
  'widget' | 'presets' | 'presetsOnly'
>

interface DateFieldMeta extends BaseFieldMeta {
  widget: 'date' | 'datetime'
  minDate?: string
  maxDate?: string
}

/** Class names to apply to TipTap nodes */
export interface RichTextNodeClasses {
  paragraph?: string
  heading?: string
  bulletList?: string
  orderedList?: string
  listItem?: string
  blockquote?: string
  codeBlock?: string
  hardBreak?: string
  /** Class for inline-mode span wrapper */
  inlineSpan?: string
  /** Class for images */
  image?: string
}

/** Configuration for single block mode */
export type SingleBlockConfig =
  | { tag: 'paragraph' }
  | { tag: 'heading' }
  | { tag: 'inline' }

interface RichTextFieldMeta extends BaseFieldMeta {
  widget: 'richtext'
  toolbar?: ('bold' | 'italic' | 'link' | 'heading')[]
  /** Class names to apply to rendered nodes */
  nodeClasses?: RichTextNodeClasses
  /** Limit editor to a single block. Specify tag type and options. */
  singleBlock?: SingleBlockConfig
  /** Class name to apply to the editor wrapper element */
  wrapperClass?: string
}

interface ImageFieldMeta extends BaseFieldMeta {
  widget: 'image'
  accept?: string[]
  maxSize?: number
}

interface ObjectFieldMeta extends BaseFieldMeta {
  widget?: 'object' | 'collapsed'
}

interface ArrayFieldMeta extends BaseFieldMeta {
  widget?: 'array' | 'tags'
  minItems?: number
  maxItems?: number
}

export interface DiscriminatedUnionFieldMeta<TOptionKey extends string = string>
  extends BaseFieldMeta {
  widget?: undefined
  discriminatorKey: string
  discriminatorLabel?: string
  optionLabels?: Partial<Record<TOptionKey, string>>
}

export type ExternalFieldStatus = 'loading' | 'resolved' | 'error'

export interface ExternalField<
  TData = unknown,
  TInput = Record<string, unknown>,
> {
  input: TInput
  status: ExternalFieldStatus
  data: TData | undefined
  error: unknown
}

export interface ExternalFieldMeta extends BaseFieldMeta {
  widget: 'external'
  resolver: string
}

export interface ResolverContext {
  signal: AbortSignal
  concurrency?: number
}

export type ResolverAdapter = (
  inputs: Record<string, unknown>[],
  context: ResolverContext,
) => Promise<unknown[]>

export interface ResolverDefinition<
  TInputShape extends z.ZodRawShape = z.ZodRawShape,
  TData = unknown,
> {
  readonly name: string
  readonly concurrency?: number
  readonly inputShape: TInputShape
  readonly adapter: ResolverAdapter
  readonly resolve?: (
    input: z.infer<z.ZodObject<TInputShape>>,
    context: ResolverContext,
  ) => Promise<TData>
  readonly load?: (
    inputs: z.infer<z.ZodObject<TInputShape>>[],
    context: ResolverContext,
  ) => Promise<TData[]>
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency: number,
): Promise<R[]> {
  if (concurrency >= items.length) return Promise.all(items.map(fn))

  const results = new Array<R>(items.length)
  let nextIndex = 0

  async function worker() {
    while (nextIndex < items.length) {
      const i = nextIndex++
      results[i] = await fn(items[i])
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  )
  return results
}

// Union of all field metas
export type CMSFieldMeta =
  | TextFieldMeta
  | NumberFieldMeta
  | BooleanFieldMeta
  | EnumFieldMeta
  | ColorFieldMeta
  | DateFieldMeta
  | RichTextFieldMeta
  | ImageFieldMeta
  | ObjectFieldMeta
  | ArrayFieldMeta
  | DiscriminatedUnionFieldMeta
  | ExternalFieldMeta

export const cms = z.registry<CMSFieldMeta>()

/** Zod schema for ProseMirror marks */
export const proseMirrorMarkSchema = z.object({
  type: z.string(),
  attrs: z.record(z.string(), z.unknown()).optional(),
})

/** Zod schema for ProseMirror nodes (recursive) */
export const proseMirrorNodeSchema: z.ZodType<ProseMirrorNode> = z.lazy(() =>
  z.object({
    type: z.string(),
    content: z.array(proseMirrorNodeSchema).optional(),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    marks: z.array(proseMirrorMarkSchema).optional(),
  }),
)

/** Minimal ProseMirror mark structure */
export interface ProseMirrorMark {
  type: string
  attrs?: Record<string, unknown>
}

/** Minimal ProseMirror node structure - allows additional properties */
export interface ProseMirrorNode {
  type: string
  content?: ProseMirrorNode[]
  text?: string
  attrs?: Record<string, unknown>
  marks?: ProseMirrorMark[]
}

/** ProseMirror document JSON (what richtext fields store/default to) */
export type ProseMirrorJSON = ProseMirrorNode

declare const RichTextBrand: unique symbol
/** RichText field renders as ReactNode but stores as ProseMirrorJSON */
export type RichTextField = ReactNode & { readonly [RichTextBrand]: true }

declare const ImageBrand: unique symbol
export type ImageField = { src: string; alt?: string } & {
  readonly [ImageBrand]: true
}

export const yjsRichTextHandler: YjsFieldHandler<Y.XmlFragment> = {
  init: () => new Y.XmlFragment(),
  isMatch: (value): value is Y.XmlFragment => value instanceof Y.XmlFragment,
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

function createExternalSchema<T extends z.ZodRawShape>(
  resolver: string,
  inputShape: T,
  meta?: ExternalFieldOptions,
) {
  const inputSchema = z.object(inputShape)
  inputSchema.register(cms, {
    ...meta,
    widget: 'external' as const,
    resolver,
  })
  return inputSchema
}

function externalField<TInputShape extends z.ZodRawShape, TData>(
  resolver: ResolverDefinition<TInputShape, TData>,
  meta?: ExternalFieldOptions,
): z.ZodObject<TInputShape> & ZodExternalField<TData>
function externalField<T extends z.ZodRawShape>(
  resolver: string,
  inputShape: T,
  meta?: ExternalFieldOptions,
): z.ZodObject<T> & ZodExternalField<unknown>
function externalField<TData>(): <T extends z.ZodRawShape>(
  resolver: string,
  inputShape: T,
  meta?: ExternalFieldOptions,
) => z.ZodObject<T> & ZodExternalField<TData>
function externalField(...args: unknown[]) {
  if (args.length === 0) {
    return <T extends z.ZodRawShape>(
      resolver: string,
      inputShape: T,
      meta?: ExternalFieldOptions,
    ) => createExternalSchema(resolver, inputShape, meta)
  }
  const first = args[0]
  if (typeof first === 'object' && first !== null && 'inputShape' in first) {
    const def = first as ResolverDefinition
    const meta = args[1] as ExternalFieldOptions | undefined
    return createExternalSchema(def.name, def.inputShape, meta)
  }
  const [resolver, inputShape, meta] = args as [
    string,
    z.ZodRawShape,
    ExternalFieldOptions | undefined,
  ]
  return createExternalSchema(resolver, inputShape, meta)
}

export const field = {
  string: (meta?: TextFieldMeta) =>
    meta ? z.string().register(cms, meta) : z.string(),

  number: (meta?: NumberFieldMeta) =>
    meta ? z.number().register(cms, meta) : z.number(),

  boolean: (meta?: BooleanFieldMeta) =>
    meta ? z.boolean().register(cms, meta) : z.boolean(),

  enum: enumField,

  object: <T extends z.ZodRawShape>(shape: T, meta?: ObjectFieldMeta) =>
    meta ? z.object(shape).register(cms, meta) : z.object(shape),

  array: <T extends z.ZodTypeAny>(item: T, meta?: ArrayFieldMeta) =>
    meta ? z.array(item).register(cms, meta) : z.array(item),

  richtext: (meta?: Omit<RichTextFieldMeta, 'widget' | 'yjs'>) =>
    // Create new schema instance for each field so metadata isn't shared
    // Register on the lazy schema first, then wrap with default
    z
      .lazy(() => proseMirrorNodeSchema)
      .register(cms, {
        ...meta,
        widget: 'richtext',
        yjs: yjsRichTextHandler,
      })
      .default({ type: 'doc' }),

  color: colorField,

  image: (meta?: Omit<ImageFieldMeta, 'widget'>) =>
    z
      .custom<ImageField>(() => true)
      .register(cms, {
        ...meta,
        widget: 'image',
      }),

  date: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    z.string().register(cms, {
      ...meta,
      widget: 'date',
    }),

  datetime: (meta?: Omit<DateFieldMeta, 'widget'>) =>
    z.string().register(cms, {
      ...meta,
      widget: 'datetime',
    }),

  external: externalField,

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

interface SlotDef {
  label?: string
  optional?: boolean
  allowedTypes?: string[]
}

export interface ComponentSchemaInput<
  TType extends string = string,
  TProps extends z.ZodObject<z.ZodRawShape> = z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, SlotDef>,
> {
  type: TType
  props: TProps
  slots?: TSlots
  defaultValues?: () => Partial<z.infer<TProps>>
  /** Icon to display in the document tree */
  treeIcon?: ReactNode
}

export type InferSlots<TSlots extends Record<string, SlotDef>> = {
  [K in keyof TSlots]: TSlots[K]['optional'] extends true
    ? ReactNode | undefined
    : ReactNode
}

export interface ExternalFieldDescriptor {
  path: string[]
  resolver: string
  inputSchema: z.ZodTypeAny
}

export function collectExternalFields(
  schema: z.ZodTypeAny,
  path: string[] = [],
): ExternalFieldDescriptor[] {
  return [...walkExternalFields(schema, path, new Set())]
}

function* walkExternalFields(
  current: z.ZodTypeAny,
  currentPath: string[],
  visited: Set<z.ZodTypeAny>,
): Generator<ExternalFieldDescriptor> {
  if (visited.has(current)) return
  visited.add(current)

  const meta = getFieldMeta(current)
  if (meta?.widget === 'external') {
    yield {
      path: currentPath,
      resolver: (meta as ExternalFieldMeta).resolver,
      inputSchema: current,
    }
    return
  }

  const unwrapped = unwrapZodSchema(current)
  if (visited.has(unwrapped) && unwrapped !== current) return
  visited.add(unwrapped)

  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodTypeAny>
    for (const [key, fieldSchema] of Object.entries(shape)) {
      yield* walkExternalFields(fieldSchema, [...currentPath, key], visited)
    }
    return
  }

  if (unwrapped instanceof z.ZodDiscriminatedUnion) {
    const def = (
      unwrapped as unknown as {
        _zod: { def: { options: z.ZodObject<z.ZodRawShape>[] } }
      }
    )._zod.def
    const seen = new Set<string>()
    for (const option of def.options) {
      const shape = option.shape as Record<string, z.ZodTypeAny>
      for (const [key, fieldSchema] of Object.entries(shape)) {
        const pathKey = [...currentPath, key].join('.')
        if (!seen.has(pathKey)) {
          seen.add(pathKey)
          yield* walkExternalFields(fieldSchema, [...currentPath, key], visited)
        }
      }
    }
    return
  }

  if ('element' in unwrapped && unwrapped.element) {
    yield* walkExternalFields(
      unwrapped.element as z.ZodTypeAny,
      [...currentPath, '*'],
      visited,
    )
  }
}

export function defineComponent<
  TType extends string,
  TProps extends z.ZodObject<z.ZodRawShape>,
  TSlots extends Record<string, SlotDef> = Record<string, never>,
>(input: ComponentSchemaInput<TType, TProps, TSlots>) {
  const externalFields = collectExternalFields(input.props)
  return { ...input, externalFields }
}

type InferInput<T extends z.ZodRawShape> = z.infer<z.ZodObject<T>>

interface DefineResolverBase<TInputShape extends z.ZodRawShape> {
  name: string
  input: TInputShape
  concurrency?: number
}

export function defineResolver<TInputShape extends z.ZodRawShape, TData>(
  config: DefineResolverBase<TInputShape> & {
    resolve: (
      input: InferInput<TInputShape>,
      context: ResolverContext,
    ) => Promise<TData>
  },
): ResolverDefinition<TInputShape, TData>
export function defineResolver<TInputShape extends z.ZodRawShape, TData>(
  config: DefineResolverBase<TInputShape> & {
    load: (
      inputs: InferInput<TInputShape>[],
      context: ResolverContext,
    ) => Promise<TData[]>
  },
): ResolverDefinition<TInputShape, TData>
export function defineResolver<TInputShape extends z.ZodRawShape, TData>(
  config: DefineResolverBase<TInputShape> & {
    resolve?: (
      input: InferInput<TInputShape>,
      context: ResolverContext,
    ) => Promise<TData>
    load?: (
      inputs: InferInput<TInputShape>[],
      context: ResolverContext,
    ) => Promise<TData[]>
  },
): ResolverDefinition<TInputShape, TData> {
  const { load, resolve, concurrency: defaultConcurrency } = config

  const adapter: ResolverAdapter = load
    ? (inputs, context) => load(inputs as InferInput<TInputShape>[], context)
    : (inputs, context) => {
        const resolveFn = resolve as NonNullable<typeof resolve>
        const limit = context.concurrency ?? defaultConcurrency ?? inputs.length
        return mapWithConcurrency(
          inputs,
          (input) => resolveFn(input as InferInput<TInputShape>, context),
          limit,
        )
      }

  return {
    name: config.name,
    concurrency: defaultConcurrency,
    inputShape: config.input,
    adapter,
    resolve: config.resolve,
    load: config.load,
  }
}

declare const externalDataPhantom: unique symbol

interface ZodExternalField<TData = unknown> {
  readonly [externalDataPhantom]: TData
}

/** Transform richtext fields (ProseMirrorNode) to ReactNode for component rendering */
type TransformRichText<T> = T extends ProseMirrorNode
  ? ReactNode
  : T extends (infer U)[]
    ? TransformRichText<U>[]
    : T extends object
      ? { [K in keyof T]: TransformRichText<T[K]> }
      : T

type InferFieldWithExternals<T> =
  T extends ZodExternalField<infer TData>
    ? T extends z.ZodObject<infer S extends z.ZodRawShape>
      ? ExternalField<TData, z.infer<z.ZodObject<S>>>
      : ExternalField<TData>
    : T extends z.ZodObject<infer S extends z.ZodRawShape>
      ? { [K in keyof S]: InferFieldWithExternals<S[K]> }
      : T extends z.ZodTypeAny
        ? z.infer<T>
        : unknown

export type PropsOf<T> = T extends {
  props: z.ZodObject<infer TShape extends z.ZodRawShape>
  slots?: infer S extends Record<string, SlotDef>
}
  ? TransformRichText<{
      [K in keyof TShape]: InferFieldWithExternals<TShape[K]>
    }> &
      (keyof S extends never ? object : { slots: InferSlots<S> })
  : never

/**
 * Iterate through Zod wrapper layers, calling the visitor at each level.
 * Stops when visitor returns a non-undefined value, or when fully unwrapped.
 * Handles circular references via a visited Set.
 */
function walkZodWrappers<T>(
  schema: z.ZodTypeAny,
  visitor: (current: z.ZodTypeAny) => T | undefined,
): { result: T | undefined; innermost: z.ZodTypeAny } {
  let current: z.ZodTypeAny = schema
  const visited = new Set<z.ZodTypeAny>()

  while (current && !visited.has(current)) {
    visited.add(current)

    const result = visitor(current)
    if (result !== undefined) {
      return { result, innermost: current }
    }

    // Try to unwrap one level
    let next: z.ZodTypeAny = current

    if (
      current instanceof z.ZodDefault ||
      current instanceof z.ZodOptional ||
      current instanceof z.ZodNullable ||
      current instanceof z.ZodLazy ||
      current instanceof z.ZodCatch ||
      current instanceof z.ZodReadonly
    ) {
      next = current.unwrap() as z.ZodTypeAny
    } else if (current instanceof z.ZodPipe) {
      const def = current.def as unknown as { in?: z.ZodTypeAny }
      if (def.in instanceof z.ZodType) {
        next = def.in
      }
    }

    if (next === current) break
    current = next
  }

  return { result: undefined, innermost: current }
}

const fieldMetaCache = new WeakMap<z.ZodType, CMSFieldMeta | undefined>()
const unwrapCache = new WeakMap<z.ZodTypeAny, z.ZodTypeAny>()

/**
 * Unwrap Zod wrapper types (ZodDefault, ZodOptional, ZodNullable, ZodLazy, etc.)
 * to get to the innermost schema that might have CMS metadata registered.
 * Results are cached using WeakMap for automatic cleanup.
 */
export function unwrapZodSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  if (unwrapCache.has(schema)) {
    // biome-ignore lint/style/noNonNullAssertion: checked
    return unwrapCache.get(schema)!
  }

  const { innermost } = walkZodWrappers(schema, () => undefined)
  unwrapCache.set(schema, innermost)
  return innermost
}

/**
 * Get CMS field metadata from a schema, checking at each unwrap level
 * since metadata could be registered on any wrapper (e.g., ZodLazy).
 * Results are cached using WeakMap for automatic cleanup.
 */
export function getFieldMeta(schema: z.ZodType): CMSFieldMeta | undefined {
  if (fieldMetaCache.has(schema)) {
    return fieldMetaCache.get(schema)
  }

  const { result } = walkZodWrappers(schema, (current) => {
    const meta = cms.get(current)
    return meta ? (meta as CMSFieldMeta) : undefined
  })

  fieldMetaCache.set(schema, result)
  return result
}

/**
 * Navigate a Zod schema to find the field schema at a given path.
 * Handles objects (shape) and arrays (element), unwrapping wrappers at each level.
 */
export function getSchemaAtPath(schema: z.ZodTypeAny, path: string | string[]) {
  const parts = Array.isArray(path) ? path : path.split('.')
  let current: z.ZodTypeAny = schema

  for (const part of parts) {
    const unwrapped = unwrapZodSchema(current)

    if ('shape' in unwrapped && unwrapped.shape) {
      const shape = unwrapped.shape as Record<string, z.ZodTypeAny>
      if (part in shape) {
        current = shape[part]
      } else {
        return null
      }
    } else if (unwrapped instanceof z.ZodDiscriminatedUnion) {
      const def = (
        unwrapped as unknown as {
          _zod: {
            def: {
              options: z.ZodObject<z.ZodRawShape>[]
            }
          }
        }
      )._zod.def
      let found: z.ZodTypeAny | null = null
      for (const option of def.options) {
        const shape = option.shape as Record<string, z.ZodTypeAny>
        if (part in shape) {
          found = shape[part]
          break
        }
      }
      if (!found) return null
      current = found
    } else if ('element' in unwrapped && unwrapped.element) {
      const index = Number.parseInt(part, 10)
      if (Number.isNaN(index)) return null
      current = unwrapped.element as z.ZodTypeAny
    } else {
      return null
    }
  }

  return current
}

/**
 * Get CMS field metadata at a path within a schema.
 * Combines getSchemaAtPath + getFieldMeta.
 */
export function getFieldMetaAtPath(
  schema: z.ZodTypeAny,
  path: string | string[],
): CMSFieldMeta | undefined {
  const fieldSchema = getSchemaAtPath(schema, path)
  return fieldSchema ? getFieldMeta(fieldSchema) : undefined
}
