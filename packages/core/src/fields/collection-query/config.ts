import * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { BaseFieldMeta } from '#schema/types.js'

import {
  type ExpandInput,
  type ExpandRead,
  expandPaths,
} from '#content/collections/expand.js'
import { splitReferencePath } from '#content/collections/field-keys.js'
import { COLLECTION_RESOLVER_NAME } from '#schema/collection.js'
import {
  type FieldLabelSource,
  withFieldMessages,
} from '#schema/field-messages.js'
import { registerCmsMeta } from '#schema/registry.js'
import { failureMessage } from '#utils/failure-message.js'

import { DEFAULT_LABELS, messages } from './collection-query.lang.js'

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
> extends Pick<BaseFieldMeta, 'label' | 'description' | 'labelPosition'> {
  /** The top-level fields to read; all when omitted. */
  fields?: readonly F[]
  /** References whose items come along under `item`, with dot paths such as `category.parent` or `sections.author`, optionally with the `fields` to read from them. */
  expand?: readonly E[]
  /** Read fields shaped like component props under each item's `props`, also of expanded items (`author.avatar`). */
  resolve?: readonly R[]
}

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

/** The read a resolve path's last field belongs to, and that field; the root read has no path. */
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

export function collectionField(
  collection: CollectionSchema,
  stored: z.ZodType,
  config: CollectionQueryConfig,
  {
    label,
    description,
    labelPosition,
  }: CollectionReadOptions<string, ExpandInput, string>,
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

export type LabelKey = keyof typeof messages

/** A generated control's English label and where a form takes the label it shows from. */
export interface ControlLabel {
  label: string
  source: FieldLabelSource
}

export const coreLabel = (key: LabelKey) => ({
  label: DEFAULT_LABELS[key],
  source: messages[key],
})

/** Builds a control with its English label and records where forms take its labels from. */
export function labelled<T extends z.ZodType>(
  { label, source }: ControlLabel,
  build: (meta: { label: string }) => T,
  options?: Readonly<Record<string, FieldLabelSource>>,
) {
  return withFieldMessages(build({ label }), {
    label: source,
    ...(options && { options }),
  })
}
