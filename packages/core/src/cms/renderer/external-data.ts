import type { ExternalField, ExternalFieldDescriptor } from '#schema'

import type {
  ExternalFieldEntry,
  NodeExternalData,
} from '../external-data/index.js'

import { matchesWildcardPath, pathKey } from '../wildcard-paths.js'

type Slot = ExternalField<unknown, unknown>

type EntryRecord = Map<string, ExternalFieldEntry | undefined>

interface CachedWrap {
  wrapped: unknown
  entriesUsed: EntryRecord
}

interface WrapCtx {
  fields: ExternalFieldDescriptor[]
  externalData: NodeExternalData | undefined
}

const wrapCache = new WeakMap<object, CachedWrap>()
const slotCache = new WeakMap<ExternalFieldEntry, Slot>()

function buildSlot(
  existing: unknown,
  entry: ExternalFieldEntry | undefined,
): Slot | undefined {
  if (!entry) {
    if (existing == null) return undefined
    return {
      input: existing,
      status: 'loading',
      data: undefined,
      error: undefined,
    }
  }
  if (entry.input != null) {
    let slot = slotCache.get(entry)
    if (!slot) {
      slot = {
        input: entry.input,
        status: entry.status,
        data: entry.data,
        error: entry.error,
      }
      slotCache.set(entry, slot)
    }
    return slot
  }
  return {
    input: existing ?? {},
    status: entry.status,
    data: entry.data,
    error: entry.error,
  }
}

function entriesStillMatch(
  used: EntryRecord,
  externalData: NodeExternalData | undefined,
): boolean {
  if (used.size === 0) return true
  for (const [key, recorded] of used) {
    if (externalData?.[key] !== recorded) return false
  }
  return true
}

function findMatchingField(
  fields: ExternalFieldDescriptor[],
  path: string[],
): ExternalFieldDescriptor | undefined {
  for (const field of fields) {
    if (matchesWildcardPath(path, field.path)) return field
  }
  return undefined
}

function wrapField(
  rawValue: unknown,
  path: string[],
  ctx: WrapCtx,
  parentEntries: EntryRecord,
): unknown {
  if (findMatchingField(ctx.fields, path)) {
    const key = pathKey(path)
    const entry = ctx.externalData?.[key]
    parentEntries.set(key, entry)
    return buildSlot(rawValue, entry) ?? rawValue
  }
  if (rawValue === null || typeof rawValue !== 'object') return rawValue
  return wrapContainer(rawValue, path, ctx, parentEntries)
}

function wrapChildren(
  rawValue: object,
  path: string[],
  ctx: WrapCtx,
  myEntries: EntryRecord,
): unknown {
  const isArr = Array.isArray(rawValue)
  const source = rawValue as Record<string, unknown>
  const keys = isArr
    ? Array.from({ length: rawValue.length }, (_, i) => String(i))
    : Object.keys(source)
  const result: Record<string, unknown> | unknown[] = isArr
    ? Array.from({ length: rawValue.length })
    : {}
  const target = result as Record<string, unknown>
  let unchanged = true
  for (const key of keys) {
    const original = source[key]
    const child = wrapField(original, [...path, key], ctx, myEntries)
    if (child !== original) unchanged = false
    target[key] = child
  }
  return unchanged ? rawValue : result
}

function wrapContainer(
  rawValue: object,
  path: string[],
  ctx: WrapCtx,
  parentEntries: EntryRecord,
): unknown {
  const cached = wrapCache.get(rawValue)
  if (cached && entriesStillMatch(cached.entriesUsed, ctx.externalData)) {
    for (const [k, v] of cached.entriesUsed) parentEntries.set(k, v)
    return cached.wrapped
  }

  const myEntries: EntryRecord = new Map()
  const wrapped = wrapChildren(rawValue, path, ctx, myEntries)
  wrapCache.set(rawValue, { wrapped, entriesUsed: myEntries })
  for (const [k, v] of myEntries) parentEntries.set(k, v)
  return wrapped
}

export function mergeExternalData(
  props: Record<string, unknown>,
  externalData?: NodeExternalData,
  externalFields?: ExternalFieldDescriptor[],
): Record<string, unknown> {
  if (!externalFields?.length) return props
  const ctx: WrapCtx = { fields: externalFields, externalData }
  const root: EntryRecord = new Map()
  const result = wrapContainer(props, [], ctx, root)
  return result as Record<string, unknown>
}
