import type * as z from 'zod'

import type { FieldPathScope } from './field-paths.js'

import { collectMetaFields } from './field-paths.js'
import {
  assertLookupList,
  matchLookupOptions,
  pickLookupOptions,
} from './lookup-options.js'

export const LOOKUP_MODES = ['search', 'list', 'tree'] as const

/** How a lookup's options are fetched and picked: searched on the server, or listed once as a flat list or a tree. */
export type LookupMode = (typeof LOOKUP_MODES)[number]

/** Values the built-in lookup widget can store; object values need a custom control. */
export type LookupPrimitive = string | number | boolean

export type LookupStoredValue =
  | LookupPrimitive
  | { readonly [key: string]: unknown }

export interface LookupOption<V = unknown> {
  readonly value: V
  readonly label: string
  readonly description?: string
  /** Thumbnail URL shown next to the label. */
  readonly image?: string
  /** Tree mode: the parent option's value; absent for roots. */
  readonly parent?: V
  /** False for options that only group others; they cannot be picked. */
  readonly selectable?: boolean
}

export interface LookupTreeNode<V = unknown> extends Omit<
  LookupOption<V>,
  'parent'
> {
  readonly children?: readonly LookupTreeNode<V>[]
}

export interface LookupContract<
  TValue extends z.ZodType<LookupStoredValue> = z.ZodType<LookupStoredValue>,
  TMode extends LookupMode = LookupMode,
> {
  /** Unique name the app registers the resolver under; fields and MCP tools refer to it. */
  readonly name: string
  /** Schema of the stored value, e.g. `field.string()` for an id. */
  readonly value: TValue
  /** How options load. */
  readonly mode: TMode
}

export type InferLookupValue<C extends LookupContract> = z.output<C['value']>

export interface LookupContext {
  signal: AbortSignal
}

export interface LookupSearchContext extends LookupContext {
  /** Most options the caller shows; list and tree lookups return all matches. */
  limit: number
}

export interface LookupResolver<C extends LookupContract = LookupContract> {
  readonly contract: C
  search(
    query: string,
    context: LookupSearchContext,
  ): Promise<readonly LookupOption<InferLookupValue<C>>[]>
  resolve(
    values: InferLookupValue<C>[],
    context: LookupContext,
  ): Promise<readonly LookupOption<InferLookupValue<C>>[]>
}

type SearchImplementation<C extends LookupContract> = Pick<
  LookupResolver<C>,
  'search' | 'resolve'
>

interface ListImplementation<V> {
  list(context: LookupContext): Promise<readonly LookupOption<V>[]>
}

export type LookupImplementation<C extends LookupContract> =
  C['mode'] extends 'search'
    ? SearchImplementation<C>
    : ListImplementation<InferLookupValue<C>>

export interface LookupConfig<
  TValue extends z.ZodType<LookupStoredValue> = z.ZodType<LookupStoredValue>,
  TMode extends LookupMode = LookupMode,
> extends Omit<LookupContract<TValue, TMode>, 'mode'> {
  /** How options load; defaults to `search`. */
  readonly mode?: TMode
}

export function defineLookup<
  TValue extends z.ZodType<LookupStoredValue>,
  TMode extends LookupMode = 'search',
>(config: LookupConfig<TValue, TMode>): LookupContract<TValue, TMode> {
  return {
    name: config.name,
    value: config.value,
    mode: config.mode ?? ('search' as TMode),
  }
}

function listResolver<C extends LookupContract>(
  contract: C,
  implementation: ListImplementation<InferLookupValue<C>>,
): LookupResolver<C> {
  const load = async (context: LookupContext) => {
    const options = await implementation.list(context)
    assertLookupList(contract.name, contract.mode, options)
    return options
  }
  return {
    contract,
    search: async (query, context) =>
      matchLookupOptions(await load(context), query, contract.mode),
    resolve: async (values, context) =>
      pickLookupOptions(await load(context), values),
  }
}

export function defineLookupResolver<C extends LookupContract>(
  contract: C,
  implementation: LookupImplementation<C>,
): LookupResolver<C> {
  const impl = implementation as
    | SearchImplementation<C>
    | ListImplementation<InferLookupValue<C>>
  if ('list' in impl) return listResolver(contract, impl)
  return {
    contract,
    search: (query, context) => impl.search(query, context),
    resolve: (values, context) => impl.resolve(values, context),
  }
}

interface TreeMapping<T, V> {
  children: (node: T) => readonly T[] | undefined
  option: (node: T) => Omit<LookupOption<V>, 'parent'>
}

function defaultMapping<V>(): TreeMapping<LookupTreeNode<V>, V> {
  return {
    children: (node) => node.children,
    option: ({ children: _children, ...option }) => option,
  }
}

/** Flattens nested data into tree lookup options, parents before their children. */
export function flattenLookupTree<V>(
  roots: readonly LookupTreeNode<V>[],
): LookupOption<V>[]
export function flattenLookupTree<T, V>(
  roots: readonly T[],
  mapping: TreeMapping<T, V>,
): LookupOption<V>[]
export function flattenLookupTree<T, V>(
  roots: readonly T[],
  mapping = defaultMapping<V>() as unknown as TreeMapping<T, V>,
) {
  const options: LookupOption<V>[] = []
  const visit = (nodes: readonly T[], parent?: { value: V }) => {
    for (const node of nodes) {
      const option = mapping.option(node)
      options.push(parent ? { ...option, parent: parent.value } : option)
      visit(mapping.children(node) ?? [], option)
    }
  }
  visit(roots)
  return options
}

export interface LookupFieldDescriptor {
  path: string[]
  lookup: string
  mode: LookupMode
  multiple: boolean
  scope?: FieldPathScope
}

export function collectLookupFields(schema: z.ZodType) {
  return collectMetaFields<LookupFieldDescriptor>(schema, (meta, visit) =>
    meta.widget === 'lookup'
      ? {
          path: visit.path,
          lookup: meta.lookup.name,
          mode: meta.lookup.mode,
          multiple: meta.multiple ?? false,
          ...(visit.scope ? { scope: visit.scope } : {}),
        }
      : null,
  )
}
