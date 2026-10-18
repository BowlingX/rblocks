import { isValidElement } from 'react'

import type { ExternalField, ExternalFieldDescriptor } from '#schema'

import type {
  ExternalFieldEntry,
  ExternalPreview,
  NodeExternalData,
} from '../external-data/index.js'

import {
  inputCacheKey,
  ownEntry,
  toPlainInput,
} from '../external-data/entry.js'
import { descriptorAt } from '../external-data/scope.js'
import { matchesWildcardPath, pathKey } from '../wildcard-paths.js'

type Slot = ExternalField<unknown, unknown>

interface UsedField {
  path: string[]
  field: ExternalFieldDescriptor | undefined
  entry: ExternalFieldEntry | undefined
}

type EntryRecord = Map<string, UsedField>

interface CachedWrap {
  wrapped: unknown
  entriesUsed: EntryRecord
  fields: ExternalFieldDescriptor[]
  previews: Record<string, ExternalPreview> | undefined
  pathKey: string
}

interface WrapCtx {
  props: Record<string, unknown>
  fields: ExternalFieldDescriptor[]
  hasSharedPaths: boolean
  externalData: NodeExternalData | undefined
  previews: Record<string, ExternalPreview> | undefined
}

// Renders the preview synchronously during the first paint and right after an
// input swap — before the store's debounced fetch has produced an entry.
function previewSlot(
  field: ExternalFieldDescriptor,
  preview: ExternalPreview,
  rawValue: unknown,
) {
  const input = toPlainInput(rawValue)
  let data: unknown
  try {
    const raw = preview(input, field.resolverConfig)
    data = field.select ? field.select(raw, input) : raw
  } catch {
    data = undefined
  }
  return { input, status: 'loading', data, error: undefined }
}

function entryMatches(
  entry: ExternalFieldEntry | undefined,
  rawValue: unknown,
) {
  return !!entry && entry.inputKey === inputCacheKey(toPlainInput(rawValue))
}

const wrapCache = new WeakMap<object, CachedWrap>()
const slotCache = new WeakMap<ExternalFieldEntry, Slot>()

function buildSlot(existing: unknown, entry: ExternalFieldEntry | undefined) {
  // A cleared/absent value has no slot even if a resolved entry lingers in the
  // store (e.g. a nullable asset field cleared back to null).
  if (existing == null) return
  if (!entry) {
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

function usedFieldsStillMatch(used: EntryRecord, ctx: WrapCtx) {
  for (const [key, { entry }] of used) {
    if (ctx.externalData?.[key] !== entry) return false
  }
  if (!ctx.hasSharedPaths) return true
  for (const { path, field } of used.values()) {
    if (descriptorAt(ctx.props, ctx.fields, path) !== field) return false
  }
  return true
}

const isExternalPath = (fields: ExternalFieldDescriptor[], path: string[]) =>
  fields.some((field) => matchesWildcardPath(path, field.path))

function wrapMatchedField(
  rawValue: unknown,
  field: ExternalFieldDescriptor,
  entry: ExternalFieldEntry | undefined,
  ctx: WrapCtx,
) {
  const preview = ctx.previews?.[field.resolver]
  if (preview && rawValue != null && !entryMatches(entry, rawValue)) {
    return previewSlot(field, preview, rawValue)
  }
  return buildSlot(rawValue, entry) ?? rawValue
}

function wrapField(
  rawValue: unknown,
  path: string[],
  ctx: WrapCtx,
  parentEntries: EntryRecord,
) {
  const field = descriptorAt(ctx.props, ctx.fields, path)
  if (field || (ctx.hasSharedPaths && isExternalPath(ctx.fields, path))) {
    const key = pathKey(path)
    const entry = ctx.externalData?.[key]
    parentEntries.set(key, { path, field, entry })
    if (field) {
      return wrapMatchedField(rawValue, field, ownEntry(entry, field), ctx)
    }
  }
  if (rawValue === null || typeof rawValue !== 'object') return rawValue
  // Rendered richtext values are React elements — walking them would recurse
  // through cyclic fiber references.
  if (isValidElement(rawValue)) return rawValue
  return wrapContainer(rawValue, path, ctx, parentEntries)
}

function wrapChildren(
  rawValue: object,
  path: string[],
  ctx: WrapCtx,
  myEntries: EntryRecord,
) {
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
) {
  const cached = wrapCache.get(rawValue)
  if (
    cached &&
    cached.fields === ctx.fields &&
    cached.previews === ctx.previews &&
    cached.pathKey === path.join('.') &&
    usedFieldsStillMatch(cached.entriesUsed, ctx)
  ) {
    for (const [k, v] of cached.entriesUsed) parentEntries.set(k, v)
    return cached.wrapped
  }

  const myEntries: EntryRecord = new Map()
  const wrapped = wrapChildren(rawValue, path, ctx, myEntries)
  wrapCache.set(rawValue, {
    wrapped,
    entriesUsed: myEntries,
    fields: ctx.fields,
    previews: ctx.previews,
    pathKey: path.join('.'),
  })
  for (const [k, v] of myEntries) parentEntries.set(k, v)
  return wrapped
}

export function mergeExternalData(
  props: Record<string, unknown>,
  externalData?: NodeExternalData,
  externalFields?: ExternalFieldDescriptor[],
  previews?: Record<string, ExternalPreview>,
) {
  if (!externalFields?.length) return props
  const ctx: WrapCtx = {
    props,
    fields: externalFields,
    hasSharedPaths:
      new Set(externalFields.map((field) => pathKey(field.path))).size <
      externalFields.length,
    externalData,
    previews,
  }
  const root: EntryRecord = new Map()
  const result = wrapContainer(props, [], ctx, root)
  return result as Record<string, unknown>
}
