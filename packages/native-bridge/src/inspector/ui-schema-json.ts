import { isValidElement, type ReactNode } from 'react'

import type { Graphic, JsonValue } from '#protocol'

/** Turns a label node into what native shows. */
export type LabelOf = (node: ReactNode) => Promise<string | Graphic>

type JsonObject = Record<string, JsonValue>

function isPrimitive(
  value: unknown,
): value is string | number | boolean | null {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  )
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false
  const prototype = Object.getPrototypeOf(value) as unknown
  return prototype === Object.prototype || prototype === null
}

async function jsonOf(
  value: unknown,
  label: LabelOf,
): Promise<JsonValue | undefined> {
  if (isPrimitive(value)) return value
  if (isValidElement(value)) return label(value)
  if (Array.isArray(value)) {
    const items = await Promise.all(value.map((item) => jsonOf(item, label)))
    return items.map((item) => item ?? null)
  }
  return isPlainObject(value) ? objectOf(value, label) : undefined
}

async function objectOf(
  value: Record<string, unknown>,
  label: LabelOf,
): Promise<JsonObject> {
  const entries = await Promise.all(
    Object.entries(value).map(
      async ([key, item]) => [key, await jsonOf(item, label)] as const,
    ),
  )
  return Object.fromEntries(
    entries.filter(
      (entry): entry is readonly [string, JsonValue] => entry[1] !== undefined,
    ),
  )
}

/** A UI schema as JSON: React nodes become labels, functions and other values JSON cannot hold drop out, holes in arrays become null. */
export function uiSchemaJson(
  uiSchema: Record<string, unknown>,
  label: LabelOf,
): Promise<JsonObject> {
  return objectOf(uiSchema, label)
}
