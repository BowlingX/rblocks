import 'server-only'
import type { SchemaRegistry } from '@rblocks/core/cms'

import { describeFormSchema } from '@rblocks/core/internal/ui/form/json-form/json-schema/describe-form-schema.js'
import { canonicalJson } from '@rblocks/core/utils/canonical-json'
import { createHash } from 'node:crypto'
import * as z from 'zod'

import type { App } from './define.js'

import { registeredApps } from './apps.js'

interface Element {
  $$typeof: symbol
  type: unknown
  props: unknown
}

const appFingerprints = new WeakMap<App, string>()

const isElement = (value: object): value is Element =>
  typeof (value as Partial<Element>).$$typeof === 'symbol'

function nameOf(type: unknown): string {
  if (typeof type === 'string') return type
  const named = type as { displayName?: string; name?: string } | null
  return named?.displayName ?? named?.name ?? typeof type
}

function formOf(schema: z.ZodType) {
  try {
    return describeFormSchema(schema)
  } catch {
    return z.toJSONSchema(schema, { unrepresentable: 'any' })
  }
}

function objectFingerprint(value: object, seen: WeakSet<object>): unknown {
  if (value instanceof z.ZodType) return fingerprint(formOf(value), seen)
  if (isElement(value)) {
    return {
      element: nameOf(value.type),
      props: fingerprint(value.props, seen),
    }
  }
  if (Array.isArray(value)) return value.map((item) => fingerprint(item, seen))
  if (value instanceof Date || value instanceof RegExp) return String(value)
  if (value instanceof Map) return fingerprint([...value], seen)
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, fingerprint(item, seen)]),
  )
}

/** `value` as JSON that names what React elements, functions and zod schemas stand for: an element by its type and props, a function by its name, a schema by the form it describes. */
function fingerprint(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'function') return `function ${value.name}`
  if (typeof value === 'symbol' || typeof value === 'bigint') {
    return String(value)
  }
  if (value === null || typeof value !== 'object') return value
  if (seen.has(value)) return 'cycle'
  seen.add(value)
  try {
    return objectFingerprint(value, seen)
  } finally {
    seen.delete(value)
  }
}

/** What `defaultValues` gives; the function by its name where two calls give different values, such as fresh ids. */
function defaultsOf(defaultValues: (() => unknown) | undefined) {
  if (!defaultValues) return
  try {
    const [first, second] = [defaultValues(), defaultValues()].map((values) =>
      fingerprint(values),
    )
    return canonicalJson(first) === canonicalJson(second)
      ? first
      : defaultValues
  } catch {
    return defaultValues
  }
}

const withDefaults = (schemas: SchemaRegistry) =>
  Object.fromEntries(
    Object.entries(schemas).map(([type, schema]) => [
      type,
      { ...schema, defaultValues: defaultsOf(schema.defaultValues) },
    ]),
  )

function appFingerprint(app: App) {
  const known = appFingerprints.get(app)
  if (known) return known
  const text = canonicalJson(
    fingerprint({
      indexSpec: app.indexSpec,
      components: withDefaults(app.schemaRegistry),
      documents: app.documentTypeRegistry,
      collections: app.collections,
      assetMetadata: app.assetMetadataSchema ?? null,
      lookups: app.lookups,
    }),
  )
  appFingerprints.set(app, text)
  return text
}

/**
 * Moves with every schema, label, flag, icon and default value the apps on
 * this server define, the same for each of them; reads the registries without
 * rendering, once per defined app.
 */
export function siteRevision(apps: readonly App[] = registeredApps()) {
  const text = apps
    .map((app) => appFingerprint(app))
    .toSorted()
    .join('\n')
  return `v1:${createHash('sha256').update(text).digest('hex')}`
}
