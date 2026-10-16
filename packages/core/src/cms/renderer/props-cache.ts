import type * as z from 'zod'

import * as Y from 'yjs'

import { getArrayElementSchema, getFieldSchemaAtPath } from '#schema'
import { isRichTextField, schemaForValue } from '#schema/schema-utils.js'
import {
  type RichTextPlaceholder,
  getYTarget,
  isListContainer,
  isRichText,
  RICH_TEXT_PLACEHOLDER_KEY,
} from '#yjs'
import { ITEM_ID_KEY } from '#yjs/proxy/types.js'

// oxlint-disable-next-line typescript/no-explicit-any
type VersionedY = Y.AbstractType<any>
type CacheableY = Y.Map<unknown> | Y.Array<unknown>

// Generalised renderer signature: the renderer-side `RichTextRenderFn` returns
// `ReactNode`, the form-side returns a placeholder object. Both fit.
type MaterializerFn = (
  value: unknown,
  fieldPath: string,
  schema: z.ZodType | undefined,
) => unknown

interface ChildVersion {
  yType: VersionedY
  version: number
}

interface CacheEntry {
  ownVersion: number
  childVersions: Map<string | number, ChildVersion>
  result: Record<string, unknown> | unknown[]
}

export interface StructuredCache {
  entries: WeakMap<CacheableY, CacheEntry>
}

export function createStructuredCache(): StructuredCache {
  return { entries: new WeakMap() }
}

const versions = new WeakMap<VersionedY, number>()
const observedRoots = new WeakSet<CacheableY>()

function bumpVersion(target: VersionedY) {
  versions.set(target, (versions.get(target) ?? 0) + 1)
}

function bumpAncestors(target: VersionedY, seen: Set<VersionedY>) {
  let cursor: VersionedY | null = target
  while (cursor && !seen.has(cursor)) {
    seen.add(cursor)
    bumpVersion(cursor)
    cursor = cursor.parent
  }
}

export function ensureRootObserved(root: CacheableY) {
  if (observedRoots.has(root)) return
  observedRoots.add(root)
  if (!versions.has(root)) versions.set(root, 0)
  root.observeDeep((events) => {
    const seen = new Set<VersionedY>()
    for (const event of events) {
      bumpAncestors(event.target as VersionedY, seen)
    }
  })
}

function getYVersion(yType: VersionedY): number {
  return versions.get(yType) ?? 0
}

function isCacheValid(entry: CacheEntry, target: CacheableY): boolean {
  return entry.ownVersion === getYVersion(target)
}

function readPrevious(
  oldEntry: CacheEntry | undefined,
  key: string | number,
  childTarget: VersionedY,
): unknown {
  if (!oldEntry) return undefined
  const oldChild = oldEntry.childVersions.get(key)
  if (oldChild?.yType !== childTarget) return undefined
  if (oldChild.version !== getYVersion(childTarget)) return undefined
  const result = oldEntry.result
  return Array.isArray(result)
    ? result[key as number]
    : (result as Record<string, unknown>)[key as string]
}

function recordAndReuse(
  yType: VersionedY,
  key: string | number,
  oldEntry: CacheEntry | undefined,
  childVersions: Map<string | number, ChildVersion>,
): unknown {
  childVersions.set(key, { yType, version: getYVersion(yType) })
  return readPrevious(oldEntry, key, yType)
}

function isUnrenderableRichText(value: unknown, schema: z.ZodType | undefined) {
  return (
    schema !== undefined &&
    typeof value === 'object' &&
    value !== null &&
    !isRichText(value) &&
    isRichTextField(schema)
  )
}

function materializeChild(
  rawValue: unknown,
  schema: z.ZodType | undefined,
  fieldPath: string,
  key: string | number,
  oldEntry: CacheEntry | undefined,
  childVersions: Map<string | number, ChildVersion>,
  renderRichText: MaterializerFn,
  cache: StructuredCache,
): unknown {
  if (isUnrenderableRichText(rawValue, schema)) return null
  const childTarget = getYTarget(rawValue)
  if (childTarget) {
    const previous = recordAndReuse(childTarget, key, oldEntry, childVersions)
    return (
      previous ??
      getStructured(rawValue, schema, fieldPath, renderRichText, cache)
    )
  }

  if (isRichText(rawValue)) {
    const previous = recordAndReuse(
      rawValue.fragment,
      key,
      oldEntry,
      childVersions,
    )
    return previous ?? renderRichText(rawValue, fieldPath, schema)
  }

  return rawValue
}

function structuredList(
  proxy: unknown[],
  schema: z.ZodType | undefined,
  parentPath: string,
  oldEntry: CacheEntry | undefined,
  childVersions: Map<string | number, ChildVersion>,
  renderRichText: MaterializerFn,
  cache: StructuredCache,
): unknown[] {
  const elementSchema = getArrayElementSchema(schema)
  const len = proxy.length
  const result: unknown[] = Array.from({ length: len })
  for (let i = 0; i < len; i++) {
    const item = proxy[i]
    const itemId =
      item && typeof item === 'object'
        ? (item as Record<string, unknown>)[ITEM_ID_KEY]
        : undefined
    const segment = typeof itemId === 'string' ? itemId : i
    result[i] = materializeChild(
      item,
      elementSchema,
      `${parentPath}.${segment}`,
      i,
      oldEntry,
      childVersions,
      renderRichText,
      cache,
    )
  }
  return result
}

function structuredObject(
  proxy: Record<string, unknown>,
  target: Y.Map<unknown>,
  schema: z.ZodType | undefined,
  parentPath: string,
  oldEntry: CacheEntry | undefined,
  childVersions: Map<string | number, ChildVersion>,
  renderRichText: MaterializerFn,
  cache: StructuredCache,
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const id = (proxy as Record<string, unknown>)[ITEM_ID_KEY]
  if (typeof id === 'string') {
    result[ITEM_ID_KEY] = id
  }
  const branch = schema && schemaForValue(schema, proxy)
  for (const key of target.keys()) {
    const fieldSchema = branch ? getFieldSchemaAtPath(branch, [key]) : undefined
    const fieldPath = parentPath ? `${parentPath}.${key}` : key
    result[key] = materializeChild(
      proxy[key],
      fieldSchema,
      fieldPath,
      key,
      oldEntry,
      childVersions,
      renderRichText,
      cache,
    )
  }
  return result
}

export function getStructured(
  proxy: unknown,
  schema: z.ZodType | undefined,
  parentPath: string,
  renderRichText: MaterializerFn,
  cache: StructuredCache,
): Record<string, unknown> | unknown[] | undefined {
  const target = getYTarget(proxy)
  if (!target) return undefined

  const ownVersion = getYVersion(target)
  const oldEntry = cache.entries.get(target)
  if (oldEntry && isCacheValid(oldEntry, target)) return oldEntry.result

  const childVersions = new Map<string | number, ChildVersion>()
  let result: Record<string, unknown> | unknown[]
  if (isListContainer(target)) {
    result = structuredList(
      proxy as unknown[],
      schema,
      parentPath,
      oldEntry,
      childVersions,
      renderRichText,
      cache,
    )
  } else {
    result = structuredObject(
      proxy as Record<string, unknown>,
      target,
      schema,
      parentPath,
      oldEntry,
      childVersions,
      renderRichText,
      cache,
    )
  }

  cache.entries.set(target, { ownVersion, childVersions, result })
  return result
}

const formCache = createStructuredCache()

const formRichTextRenderer: MaterializerFn = (value) => {
  if (!isRichText(value)) return
  const placeholder: RichTextPlaceholder = {
    type: 'doc',
    [RICH_TEXT_PLACEHOLDER_KEY]: true,
  }
  return placeholder
}

/**
 * Form-side snapshot of a Yjs proxy. Returns the same shape as
 * `proxy.toJSON()` — including `{ type: 'doc', _$blocksRef: <id> }` placeholders
 * for richtext fields — but reuses unchanged sub-trees by reference, so an edit
 * only re-walks the path from the root to the changed Y type.
 */
export function getFormSnapshot(
  proxy: unknown,
): Record<string, unknown> | undefined {
  const target = getYTarget(proxy)
  if (!target) return undefined
  ensureRootObserved(target)
  return getStructured(
    proxy,
    undefined,
    '',
    formRichTextRenderer,
    formCache,
  ) as Record<string, unknown>
}
