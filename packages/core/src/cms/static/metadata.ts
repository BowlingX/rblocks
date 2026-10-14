import { get, unset } from 'es-toolkit/compat'

import type { DocumentTypeRegistry, MetaPropsOf } from '#schema'

import { storedMeta } from '#content/documents/meta.js'

import {
  createPropsResolver,
  type PropsResolverConfig,
} from './resolve-props.js'

export type ResolvedDocumentMeta<TRegistry> = {
  [K in keyof TRegistry]: TRegistry[K] extends { meta: infer TMeta }
    ? { type: K; fields: MetaPropsOf<TMeta> }
    : never
}[keyof TRegistry]

/** Stored page meta parsed with its type's schema and shaped like props; meta that no longer fits keeps its stored fields, with a warning naming `label`. External fields resolve where the author or `defaultMeta` set them. Undefined without a known type. */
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
  const docType = registry[type]
  if (!docType) return
  const stored = storedMeta(docType, fields)
  const parsed = docType.meta.safeParse(stored)
  if (!parsed.success) {
    console.warn(
      `[rblocks] ${label}: meta no longer fits type "${type}" and is shaped as stored.`,
      parsed.error.issues,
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
