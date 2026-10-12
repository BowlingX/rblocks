import * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { BaseFieldMeta } from '#schema/types.js'

import { failureMessage } from '#cms/static/resolve-external-fields.js'
import { expandPaths, pathTarget } from '#content/collections/expand.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'
import { registerCmsMeta } from '#schema/registry.js'

interface ReadConfig {
  collection: string
  fields: string[] | null
  expand: string[]
  resolve: string[]
}

/** The static part of a collection list, sent with every resolver input: what it reads, its fixed query and what editors may change. */
export interface CollectionListConfig extends ReadConfig {
  kind: 'query'
  where: Record<string, unknown> | null
  orderBy: string | null
  direction: 'asc' | 'desc'
  first: number
  editable: {
    where: string[]
    orderBy: string[]
    direction: boolean
    firstMax: number | null
  }
}

/** The static part of a list of picked items: what it reads and how many items editors may pick. */
export interface CollectionPickConfig extends ReadConfig {
  kind: 'pick'
  max: number
}

export type CollectionQueryConfig = CollectionListConfig | CollectionPickConfig

export interface CollectionReadOptions<
  F extends string,
  E extends string,
  R extends string,
> extends Pick<BaseFieldMeta, 'label' | 'description' | 'labelPosition'> {
  /** The top-level fields to read; all when omitted. */
  fields?: readonly F[]
  /** Reference fields, among the read ones, whose items come along under `item`, and dot paths below them such as `category.parent`. */
  expand?: readonly E[]
  /** Read fields shaped like component props under each item's `props`, such as a cover asset or richtext, also of expanded items (`author.avatar`). */
  resolve?: readonly R[]
}

/** Collects a problem when `value` is not a whole number from 1 to `max`. */
export function countProblem(
  problems: string[],
  name: string,
  value: number,
  max: number,
) {
  if (!Number.isInteger(value) || value < 1 || value > max) {
    problems.push(`${name} must be a whole number from 1 to ${max}.`)
  }
}

function expandOf(collection: CollectionSchema, expand: readonly string[]) {
  try {
    return { paths: expandPaths(collection, expand), problems: [] }
  } catch (error) {
    return { paths: [...expand].toSorted(), problems: [failureMessage(error)] }
  }
}

function resolvable(
  collection: CollectionSchema,
  read: ReadonlySet<string>,
  expand: readonly string[],
  path: string,
) {
  const segments = path.split('.')
  const field = segments.pop()!
  if (segments.length === 0) return read.has(field)
  const owner = segments.join('.')
  const target = expand.includes(owner) && pathTarget(collection, owner)
  return !!target && field in target.fields.shape
}

/** The checked, sorted read options of a collection field, collecting what does not fit the collection. */
export function readConfig(
  collection: CollectionSchema,
  options: CollectionReadOptions<string, string, string>,
  problems: string[],
): ReadConfig {
  const fields = options.fields ? [...options.fields].toSorted() : null
  const read = new Set(fields ?? Object.keys(collection.fields.shape))
  const expand = expandOf(collection, options.expand ?? [])
  const resolve = [...(options.resolve ?? [])].toSorted()
  problems.push(
    ...(fields ?? [])
      .filter((key) => !(key in collection.fields.shape))
      .map((key) => `field "${key}" does not exist.`),
    ...(options.expand ?? [])
      .filter((path) => path !== '$ancestors' && !read.has(path.split('.')[0]!))
      .map((path) => `expand "${path}" does not start at a read field.`),
    ...expand.problems,
    ...resolve
      .filter((path) => !resolvable(collection, read, expand.paths, path))
      .map(
        (path) =>
          `resolve "${path}" is no read field or field of an expanded item.`,
      ),
    ...(collection.publicRead
      ? []
      : [
          'the collection needs publicRead, or the site cannot read its items.',
        ]),
  )
  return {
    collection: collection.name,
    fields,
    expand: expand.paths,
    resolve,
  }
}

/** Registers a collection field whose stored value is `stored`, resolved by the built-in collection resolver with `config`, once its definition has no problems. */
export function collectionField(
  collection: CollectionSchema,
  stored: z.ZodType,
  config: CollectionQueryConfig,
  {
    label,
    description,
    labelPosition,
  }: CollectionReadOptions<string, string, string>,
  problems: readonly string[],
) {
  if (problems.length > 0) {
    throw new Error(
      `Collection field for "${collection.name}":\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    )
  }
  return registerCmsMeta(
    z.lazy(() => stored),
    {
      label,
      description,
      labelPosition,
      widget: 'external',
      resolver: COLLECTION_RESOLVER_NAME,
      refetch: 'always',
      resolverConfig: config,
    },
  )
}
