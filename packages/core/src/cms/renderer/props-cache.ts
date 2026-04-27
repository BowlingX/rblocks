import type { z } from 'zod'

import * as Y from 'yjs'

import { getArrayElementSchema, getFieldSchemaAtPath } from '#schema'
import { getYTarget, isRichText } from '#yjs'

import type { RichTextRenderFn } from '../richtext.js'

// oxlint-disable-next-line typescript/no-explicit-any
type VersionedY = Y.AbstractType<any>
type CacheableY = Y.Map<unknown> | Y.Array<unknown>

interface ChildVersion {
  yType: VersionedY
  version: number
}

interface CacheEntry {
  ownVersion: number
  childVersions: Map<string | number, ChildVersion>
  result: Record<string, unknown> | unknown[]
}

const versions = new WeakMap<VersionedY, number>()
const observedRoots = new WeakSet<CacheableY>()
const cache = new WeakMap<CacheableY, CacheEntry>()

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

function materializeChild(
  rawValue: unknown,
  schema: z.ZodType | undefined,
  fieldPath: string,
  key: string | number,
  oldEntry: CacheEntry | undefined,
  childVersions: Map<string | number, ChildVersion>,
  renderRichText: RichTextRenderFn,
): unknown {
  const childTarget = getYTarget(rawValue)
  if (childTarget) {
    const previous = recordAndReuse(childTarget, key, oldEntry, childVersions)
    return (
      previous ?? getStructured(rawValue, schema, fieldPath, renderRichText)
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

function structuredArray(
  proxy: unknown[],
  target: Y.Array<unknown>,
  schema: z.ZodType | undefined,
  parentPath: string,
  oldEntry: CacheEntry | undefined,
  childVersions: Map<string | number, ChildVersion>,
  renderRichText: RichTextRenderFn,
): unknown[] {
  const elementSchema = getArrayElementSchema(schema)
  const len = target.length
  const result: unknown[] = Array.from({ length: len })
  for (let i = 0; i < len; i++) {
    result[i] = materializeChild(
      proxy[i],
      elementSchema,
      `${parentPath}.${i}`,
      i,
      oldEntry,
      childVersions,
      renderRichText,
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
  renderRichText: RichTextRenderFn,
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const key of target.keys()) {
    const fieldSchema = schema ? getFieldSchemaAtPath(schema, [key]) : undefined
    const fieldPath = parentPath ? `${parentPath}.${key}` : key
    result[key] = materializeChild(
      proxy[key],
      fieldSchema,
      fieldPath,
      key,
      oldEntry,
      childVersions,
      renderRichText,
    )
  }
  return result
}

export function getStructured(
  proxy: unknown,
  schema: z.ZodType | undefined,
  parentPath: string,
  renderRichText: RichTextRenderFn,
): Record<string, unknown> | unknown[] | undefined {
  const target = getYTarget(proxy)
  if (!target) return undefined

  const ownVersion = getYVersion(target)
  const oldEntry = cache.get(target)
  if (oldEntry && isCacheValid(oldEntry, target)) return oldEntry.result

  const childVersions = new Map<string | number, ChildVersion>()
  const result =
    target instanceof Y.Array
      ? structuredArray(
          proxy as unknown[],
          target,
          schema,
          parentPath,
          oldEntry,
          childVersions,
          renderRichText,
        )
      : structuredObject(
          proxy as Record<string, unknown>,
          target,
          schema,
          parentPath,
          oldEntry,
          childVersions,
          renderRichText,
        )

  cache.set(target, { ownVersion, childVersions, result })
  return result
}
