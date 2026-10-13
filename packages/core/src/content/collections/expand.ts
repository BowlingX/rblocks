import { isPlainObject } from 'es-toolkit'

import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import { referenceFieldTarget } from '#fields/reference/targets.js'

import type { ReferrersEntry } from './types.js'

import { type ReferenceHop, splitReferencePath } from './field-keys.js'
import { orderVariables } from './order-variables.js'

const EXPAND_HOPS_MAX = 3
const EXPAND_PATHS_MAX = 16
const ANCESTORS = '$ancestors'

/** An expand entry as written: a dot path, or one with the top-level fields to read from the items it reaches. */
export type ExpandInput =
  | string
  | { path: string; fields?: readonly string[] | null }

/** A normalized expand entry. */
export interface ExpandRead {
  /** Dot path such as `sections.author.team` or `category.$ancestors`. */
  path: string
  /** The reference keys it passes, one per hop. */
  hops: string[]
  /** Top-level fields read from the items it reaches; null for all. */
  fields: string[] | null
}

export const treeReferenceKeys = (
  collection: CollectionSchema,
  keys: readonly string[],
) =>
  keys.filter(
    (key) => referenceFieldTarget(collection, key)?.parentField !== undefined,
  )

/** The fields a filter compares with `within`, also inside `$or` and `$not`. */
export function withinKeys(where: object | null | undefined) {
  if (!isPlainObject(where)) return []
  const { $or, $not } = where
  const groups = [where, ...(Array.isArray($or) ? $or : []), $not]
  return [
    ...new Set(
      groups.flatMap((group) =>
        isPlainObject(group)
          ? Object.entries(group).flatMap(([key, condition]) =>
              isPlainObject(condition) && 'within' in condition ? [key] : [],
            )
          : [],
      ),
    ),
  ]
}

type Referrers = Readonly<Record<string, ReferrersEntry>>

export type ReferrerRead = ReferrersEntry & { collection: CollectionSchema }

function referrerCollection(
  alias: string,
  entry: ReferrersEntry,
  registry: CollectionRegistry | undefined,
) {
  if (typeof entry.collection !== 'string') return entry.collection
  const named = registry?.[entry.collection]
  if (!named) {
    throw new Error(
      `referencedBy "${alias}": collection "${entry.collection}" is not registered.`,
    )
  }
  return named
}

/** `referencedBy` with each collection replaced by its name, e.g. for a cache key. */
export function referrerNames(referencedBy: Referrers | undefined) {
  if (!referencedBy) return
  const named: Record<string, ReferrersEntry> = {}
  for (const [alias, entry] of Object.entries(referencedBy)) {
    named[alias] = {
      ...entry,
      collection:
        typeof entry.collection === 'string'
          ? entry.collection
          : entry.collection.name,
    }
  }
  return named
}

/** The collections a read depends on, e.g. to tag cached reads. */
export function readCollections(
  collection: CollectionSchema,
  read: {
    expand?: readonly ExpandRead[]
    subtrees?: readonly string[]
    referencedBy?: Referrers
  },
  registry?: CollectionRegistry,
) {
  return [
    ...new Set([
      collection,
      ...(read.expand ?? []).flatMap(
        ({ hops }) =>
          hopsFrom(collection, hops)?.map(({ target }) => target) ?? [],
      ),
      ...(read.subtrees ?? []).flatMap(
        (key) => referenceFieldTarget(collection, key) ?? [],
      ),
      ...Object.entries(read.referencedBy ?? {}).map(([alias, entry]) =>
        referrerCollection(alias, entry, registry),
      ),
    ]),
  ]
}

/** `referencedBy` entries in alias order; throws for one not pointing at `collection`. */
export function referrerReads(
  collection: CollectionSchema,
  referencedBy: Referrers | undefined,
  registry?: CollectionRegistry,
): [string, ReferrerRead][] {
  const reads = Object.entries(referencedBy ?? {})
    .toSorted(([left], [right]) => left.localeCompare(right))
    .map(([alias, entry]): [string, ReferrerRead] => [
      alias,
      { ...entry, collection: referrerCollection(alias, entry, registry) },
    ])
  for (const [alias, entry] of reads) {
    if (
      referenceFieldTarget(entry.collection, entry.field)?.name !==
      collection.name
    ) {
      throw new Error(
        `referencedBy "${alias}": field "${entry.field}" of collection "${entry.collection.name}" does not reference collection "${collection.name}".`,
      )
    }
    if (entry.within && !collection.parentField) {
      throw new Error(
        `referencedBy "${alias}": collection "${collection.name}" is no tree, so it reads no items within.`,
      )
    }
  }
  return reads
}

export function referencedByVariables(
  reads: readonly (readonly [string, ReferrerRead])[],
) {
  const entries = reads.map(([, entry]) => entry)
  return {
    referencedBy: entries.map((entry) => ({
      collection: entry.collection.name,
      field: entry.field,
      within: entry.within ?? false,
      ...orderVariables(entry),
      first: entry.first ?? null,
      fields: entry.fields ? [...entry.fields] : null,
    })),
    withReferencedBy: entries.length > 0,
  }
}

function hopsFrom(collection: CollectionSchema, keys: readonly string[]) {
  const hops: ReferenceHop[] = []
  let current = collection
  for (const key of keys) {
    const target = referenceFieldTarget(current, key)
    if (!target) return null
    hops.push({ key, segments: key.split('.'), target })
    current = target
  }
  return hops
}

function expandHops(collection: CollectionSchema, path: string) {
  const hops: ReferenceHop[] = []
  let target = collection
  let rest = path
  while (rest !== '' && rest !== ANCESTORS) {
    const split = splitReferencePath(target, rest)
    if (!split) {
      throw new Error(
        `expand "${path}" does not follow reference fields of collection "${collection.name}".`,
      )
    }
    hops.push(split.hop)
    target = split.hop.target
    rest = split.rest
  }
  if (hops.length > EXPAND_HOPS_MAX) {
    throw new Error(`expand "${path}" goes more than 3 references deep.`)
  }
  if (rest === ANCESTORS && !target.parentField) {
    throw new Error(
      `expand "${path}": collection "${target.name}" is no tree, so its items have no ancestors.`,
    )
  }
  return {
    hops: hops.map(({ key }) => key),
    target,
    ancestors: rest === ANCESTORS,
  }
}

const isAncestorsPath = (path: string) =>
  path === ANCESTORS || path.endsWith(`.${ANCESTORS}`)

interface PendingRead {
  hops: string[]
  /** Null for all fields; undefined until an entry names the path itself. */
  fields: Set<string> | null | undefined
}

/** `known` fields with `fields` added; null, for all fields, when either is. */
export const mergeFields = (
  known: ReadonlySet<string> | null | undefined,
  fields: Iterable<string> | null,
) =>
  known === null || fields === null
    ? null
    : new Set([...(known ?? []), ...fields])

function addRead(
  reads: Map<string, PendingRead>,
  hops: string[],
  path = hops.join('.'),
) {
  const read = reads.get(path) ?? { hops, fields: undefined }
  reads.set(path, read)
  return read
}

function fieldsOf(input: ExpandInput, target: CollectionSchema) {
  const fields = typeof input === 'string' ? null : input.fields
  if (!fields) return null
  const missing = fields.filter((field) => !(field in target.fields.shape))
  if (missing.length > 0) {
    throw new Error(
      `expand "${typeof input === 'string' ? input : input.path}": collection "${target.name}" has no field ${missing.map((field) => `"${field}"`).join(', ')}.`,
    )
  }
  return fields
}

/** Adds to each read with named fields the field its deeper hops continue through. */
function addContinuations(reads: ReadonlyMap<string, PendingRead>) {
  for (const [path, { hops }] of reads) {
    if (hops.length > 0 && !isAncestorsPath(path)) {
      reads
        .get(hops.slice(0, -1).join('.'))
        ?.fields?.add(hops.at(-1)!.split('.')[0]!)
    }
  }
}

/** The normalized reads of `entries`: each path once with the hops it passes through, sorted; fields of one path merge, all of them when one entry names none, and include the fields a deeper hop continues through. Throws for a path the collection cannot expand. */
export function expandPaths(
  collection: CollectionSchema,
  entries: readonly ExpandInput[],
): ExpandRead[] {
  const reads = new Map<string, PendingRead>()
  for (const entry of entries) {
    const path = typeof entry === 'string' ? entry : entry.path
    const { hops, target, ancestors } = expandHops(collection, path)
    for (const end of hops.keys()) addRead(reads, hops.slice(0, end + 1))
    const read = addRead(reads, hops, path)
    read.fields = mergeFields(
      read.fields,
      ancestors ? null : fieldsOf(entry, target),
    )
  }
  addContinuations(reads)
  if (reads.size > EXPAND_PATHS_MAX) {
    throw new Error(`expand takes at most ${EXPAND_PATHS_MAX} paths.`)
  }
  return [...reads]
    .map(([path, { hops, fields }]) => ({
      path,
      hops,
      fields: fields ? [...fields].toSorted() : null,
    }))
    .toSorted((left, right) => left.path.localeCompare(right.path))
}

function childReads(reads: readonly ExpandRead[], hops: readonly string[]) {
  return reads.filter(
    (read) =>
      !isAncestorsPath(read.path) &&
      read.hops.length === hops.length + 1 &&
      hops.every((hop, index) => read.hops[index] === hop),
  )
}

interface WireEntry {
  path: string[]
  fields: string[] | null
  expand: WireEntry[]
}

export function expandVariables(reads: readonly ExpandRead[]) {
  const below = (hops: readonly string[]): WireEntry[] =>
    childReads(reads, hops).map((read) => ({
      path: read.hops.at(-1)!.split('.'),
      fields: read.fields,
      expand: below(read.hops),
    }))
  const expand = below([])
  return {
    expand,
    withExpand: expand.length > 0,
    withAncestors: reads.some((read) => read.path === ANCESTORS),
    withReferencedAncestors: reads.some(
      (read) => read.path !== ANCESTORS && isAncestorsPath(read.path),
    ),
  }
}

/** One hop of an expansion: where its references sit in the holding item, their collection, the fields read and the hops below. */
export interface ExpandNode {
  segments: string[]
  target: CollectionSchema
  fields: string[] | null
  children: ExpandNode[]
}

export function expandPlan(
  collection: CollectionSchema,
  reads: readonly ExpandRead[],
): ExpandNode[] {
  const below = (owner: CollectionSchema, hops: readonly string[]) =>
    childReads(reads, hops).flatMap((read): ExpandNode[] => {
      const key = read.hops.at(-1)!
      const target = referenceFieldTarget(owner, key)
      return target
        ? [
            {
              segments: key.split('.'),
              target,
              fields: read.fields,
              children: below(target, read.hops),
            },
          ]
        : []
    })
  return below(collection, [])
}
