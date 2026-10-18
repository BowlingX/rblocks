import { get, unset } from 'es-toolkit/compat'

import type { DocumentTypeRegistry, MetaPropsOf } from '#schema'

import { storedMeta } from '#content/documents/meta.js'
import { diagnostics } from '#observability'
import { ownValue } from '#utils/own-value.js'

import {
  createPropsResolver,
  type PropsResolverConfig,
} from './resolve-props.js'

export type ResolvedDocumentMeta<TRegistry> = {
  [K in keyof TRegistry]: TRegistry[K] extends { meta: infer TMeta }
    ? { type: K; fields: MetaPropsOf<TMeta> }
    : never
}[keyof TRegistry]

/** Stored page meta shaped like props, undefined for unknown types; meta that no longer fits warns naming `label`. */
export async function resolveDocumentMeta<
  TRegistry extends DocumentTypeRegistry,
>(
  registry: TRegistry,
  raw: unknown,
  label: string,
  config: PropsResolverConfig,
) {
  const { type, fields } = (raw ?? {}) as { type?: unknown; fields?: unknown }
  if (typeof type !== 'string') return
  const docType = ownValue(registry, type)
  if (!docType) return
  const stored = storedMeta(docType, fields)
  const parsed = docType.meta.safeParse(stored)
  if (!parsed.success) {
    diagnostics.warn(
      { label, type, issues: parsed.error.issues },
      'Document metadata no longer fits its schema',
    )
  }
  const data = parsed.success ? parsed.data : stored
  const defaults = docType.defaultMeta?.()
  for (const { path } of docType.externalFields) {
    if (
      !path.includes('*') &&
      (get(fields, path) ?? get(defaults, path)) == null
    ) {
      unset(data, path)
    }
  }
  const [props] = await createPropsResolver(docType.meta, config)([data])
  return { type, fields: props } as ResolvedDocumentMeta<TRegistry>
}
