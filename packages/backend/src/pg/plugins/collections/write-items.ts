import type { PgClient } from 'postgraphile/@dataplan/pg'

import { repeatCheck } from '@rblocks/core/content'
import * as z from 'zod'

import type {
  ImportCollectionItemsInput,
  PatchCollectionItemInput,
  UpsertCollectionItemInput,
} from '#gql-types.js'

import {
  invalidInput,
  parse,
  type Problem,
  schemaProblems,
} from '#pg/plugins/validation.js'

import { keyProblems, mergeFields } from './merge.js'
import { writeSchema } from './write-schema.js'

const MAX_ITEMS = 10_000

const DataSchema = z.record(z.string(), z.unknown())

const EntriesSchema = z
  .array(z.object({ data: DataSchema, fields: z.array(z.string()).nullish() }))
  .max(MAX_ITEMS)

const ItemsSchema = z.array(DataSchema).max(MAX_ITEMS)

type Data = z.infer<typeof DataSchema>

type Entry = z.infer<typeof EntriesSchema>[number]

type PathOf = (path: readonly PropertyKey[]) => readonly PropertyKey[]

interface Holder {
  key: string | null
  id: string | null
  data: Data | null
}

async function schemaOf(client: PgClient, collection: string) {
  const target = await writeSchema(client, { collection })
  if (!target) throw new Error(`Collection "${collection}" has no write schema`)
  return target
}

type WriteTarget = Awaited<ReturnType<typeof schemaOf>>

function check(problems: readonly Problem[], pathOf: PathOf = (path) => path) {
  if (problems.length === 0) return
  throw invalidInput(
    problems.map(({ path, message }) => ({ path: pathOf(path), message })),
  )
}

const patched = (stored: Data, entry: Entry, known: ReadonlySet<string>) =>
  mergeFields(
    stored,
    entry.data,
    entry.fields ?? Object.keys(entry.data),
    known,
  )

async function writeChanges(
  client: PgClient,
  collection: string,
  creates: readonly Data[],
  updates: readonly { id: string; data: Data }[],
  revisions = false,
) {
  const { rows } = await client.query<{
    created: string[]
    changed: string[]
    revisions: number[] | null
  }>({
    text: 'select created, changed, revisions from app_private.write_collection_items($1, $2::jsonb, $3::jsonb, $4)',
    values: [
      collection,
      JSON.stringify(creates),
      JSON.stringify(updates),
      revisions,
    ],
  })
  return rows[0]!
}

/** Merges the named top-level fields into the locked draft, validates the result and saves it. */
export async function patchItem(
  client: PgClient,
  input: PatchCollectionItemInput,
) {
  const entry = { data: parse(DataSchema, input.data), fields: input.fields }
  const { rows } = await client.query<{ data: Data }>({
    text: 'select app_private.begin_collection_patch($1, $2, $3) as data',
    values: [input.collection, input.id, input.revision ?? null],
  })
  const target = await schemaOf(client, input.collection)
  const data = patched(rows[0]!.data, entry, target.fields)
  check(schemaProblems(target.schema, data))
  const { revisions } = await writeChanges(
    client,
    input.collection,
    [],
    [{ id: input.id, data }],
    true,
  )
  return { id: input.id, revision: revisions![0]!, created: false }
}

const keysOf = (entries: readonly Entry[], key: string) => {
  const top = key.split('.')[0]!
  return entries.map(({ data }) => ({ [top]: data[top] }))
}

/** Unique values and tree slug paths an entry repeats from an earlier one; the upsert key's repeats are `keyProblems`. */
function repeatProblems(
  writes: readonly { data: Data }[],
  target: WriteTarget,
  key: string | null,
) {
  const repeats = repeatCheck(
    {
      ...target,
      uniqueKeys: target.uniqueKeys.filter((unique) => unique !== key),
    },
    (index) => `item ${index}`,
  )
  return writes.flatMap(({ data }, index) =>
    repeats(data, index).map((problem) => ({
      path: [index, problem.key],
      message: problem.message,
    })),
  )
}

async function planEntries(
  client: PgClient,
  collection: string,
  entries: readonly Entry[],
  key: string | null,
) {
  const { rows: holders } = await client.query<Holder>({
    text: 'select key, id, data from app_private.begin_collection_items($1, $2, $3)',
    values: [collection, key, JSON.stringify(key ? keysOf(entries, key) : [])],
  })
  const target = await schemaOf(client, collection)
  const writes = entries.map((entry, index) => {
    const holder = holders[index]
    return holder?.id && holder.data
      ? { id: holder.id, data: patched(holder.data, entry, target.fields) }
      : { id: null, data: entry.data }
  })
  const problems = [
    ...(key ? keyProblems(holders, key) : []),
    ...repeatProblems(writes, target, key),
    ...schemaProblems(
      z.array(target.schema),
      writes.map((write) => write.data),
    ),
  ]
  return { writes, problems }
}

interface WriteOptions {
  pathOf?: PathOf
  /** Also returns the revision of each written item. */
  revisions?: boolean
}

/** The revisions of `writes`, which the write returns for the created items first, then the updated. */
function inInputOrder(
  writes: readonly { id: string | null }[],
  revisions: readonly number[],
  creates: number,
) {
  const fresh = revisions.values()
  const updated = revisions.slice(creates).values()
  return writes.map((write) => (write.id ? updated : fresh).next().value!)
}

async function writeOnce(
  client: PgClient,
  collection: string,
  entries: readonly Entry[],
  key: string | null,
  options: WriteOptions,
) {
  const { writes, problems } = await planEntries(
    client,
    collection,
    entries,
    key,
  )
  check(problems, options.pathOf)
  const creates = writes.filter((write) => !write.id).map((write) => write.data)
  const updates = writes.flatMap((write) =>
    write.id ? [{ id: write.id, data: write.data }] : [],
  )
  const written = await writeChanges(
    client,
    collection,
    creates,
    updates,
    options.revisions,
  )
  const fresh = written.created.values()
  return {
    ids: writes.map((write) => write.id ?? fresh.next().value!),
    revisions:
      written.revisions &&
      inInputOrder(writes, written.revisions, creates.length),
    created: creates.length,
    updated: written.changed.length,
    unchanged: updates.length - written.changed.length,
  }
}

function conflictsOf(detail: string) {
  try {
    return JSON.parse(detail) as unknown
  } catch {
    return null
  }
}

function isKeyRace(error: unknown, key: string) {
  const { code, detail } = error as { code?: unknown; detail?: unknown }
  if (code === 'BL011') return true
  if (code !== 'BL015' || typeof detail !== 'string') return false
  const conflicts = conflictsOf(detail)
  return (
    Array.isArray(conflicts) &&
    conflicts.some((conflict: { field?: unknown }) => conflict.field === key)
  )
}

async function writeEntries(
  client: PgClient,
  collection: string,
  entries: readonly Entry[],
  key: string | null,
  options: WriteOptions = {},
) {
  const write = () => writeOnce(client, collection, entries, key, options)
  if (!key) return write()
  await client.query({ text: 'savepoint key_race' })
  try {
    return await write()
  } catch (error) {
    if (!isKeyRace(error, key)) throw error
    await client.query({ text: 'rollback to savepoint key_race' })
    return write()
  }
}

/** Creates the item or patches the one holding its key with the fields it names. */
export async function upsertItem(
  client: PgClient,
  input: UpsertCollectionItemInput,
) {
  const entry = { data: parse(DataSchema, input.data), fields: input.fields }
  const { ids, revisions, created } = await writeEntries(
    client,
    input.collection,
    [entry],
    input.key,
    { pathOf: ([, ...path]) => path, revisions: true },
  )
  return { id: ids[0]!, revision: revisions![0]!, created: created > 0 }
}

/** Creates or, with `upsert`, patches the items holding each key, in one validated set-based write. */
export const importItems = (
  client: PgClient,
  input: ImportCollectionItemsInput,
) =>
  writeEntries(
    client,
    input.collection,
    input.upsert
      ? parse(EntriesSchema, input.items)
      : parse(ItemsSchema, input.items).map((data) => ({ data })),
    input.upsert ?? null,
  )
