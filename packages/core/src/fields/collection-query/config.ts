import type * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'

import {
  type ExpandInput,
  type ExpandRead,
  expandPaths,
} from '#content/collections/expand.js'
import { splitReferencePath } from '#content/collections/field-keys.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'
import { failureMessage } from '#utils/failure-message.js'

import { listField, type ListFieldMeta } from '../list-field/field.js'

interface ReadConfig {
  collection: string
  fields: string[] | null
  expand: ExpandRead[]
  resolve: string[]
}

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

export interface CollectionPickConfig extends ReadConfig {
  kind: 'pick'
  max: number
}

export type CollectionQueryConfig = CollectionListConfig | CollectionPickConfig

export interface CollectionReadOptions<
  F extends string,
  E extends ExpandInput,
  R extends string,
> extends ListFieldMeta {
  /** The top-level fields to read; all when omitted. */
  fields?: readonly F[]
  /** References whose items come along under `item`, such as `category.parent`, optionally with the `fields` to read. */
  expand?: readonly E[]
  /** Read fields shaped like component props under each item's `props`, also of expanded items (`author.avatar`). */
  resolve?: readonly R[]
}

function expandOf(
  collection: CollectionSchema,
  expand: readonly ExpandInput[],
) {
  try {
    return { reads: expandPaths(collection, expand), problems: [] }
  } catch (error) {
    return { reads: [], problems: [failureMessage(error)] }
  }
}

function resolveOwner(collection: CollectionSchema, path: string) {
  const hops: string[] = []
  let target = collection
  let rest = path
  for (
    let split = splitReferencePath(target, rest);
    split?.rest;
    split = splitReferencePath(target, rest)
  ) {
    hops.push(split.hop.key)
    target = split.hop.target
    rest = split.rest
  }
  return { owner: hops.join('.'), target, field: rest }
}

function resolveProblem(
  collection: CollectionSchema,
  read: ReadonlySet<string>,
  reads: readonly ExpandRead[],
  path: string,
) {
  const { owner, target, field } = resolveOwner(collection, path)
  const entry = reads.find((candidate) => candidate.path === owner)
  const fits =
    owner === ''
      ? read.has(field)
      : entry !== undefined &&
        (entry.fields?.includes(field) ?? field in target.fields.shape)
  return fits
    ? []
    : [`resolve "${path}" is no read field of an item or an expanded item.`]
}

export function readConfig(
  collection: CollectionSchema,
  options: CollectionReadOptions<string, ExpandInput, string>,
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
      .map((entry) => (typeof entry === 'string' ? entry : entry.path))
      .filter((path) => path !== '$ancestors' && !read.has(path.split('.')[0]!))
      .map((path) => `expand "${path}" does not start at a read field.`),
    ...expand.problems,
    ...resolve.flatMap((path) =>
      resolveProblem(collection, read, expand.reads, path),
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
    expand: expand.reads,
    resolve,
  }
}

export const collectionField = (
  collection: CollectionSchema,
  stored: z.ZodType,
  config: CollectionQueryConfig,
  options: ListFieldMeta,
  problems: readonly string[],
) =>
  listField(
    `Collection field for "${collection.name}"`,
    COLLECTION_RESOLVER_NAME,
    stored,
    config,
    options,
    problems,
  )
