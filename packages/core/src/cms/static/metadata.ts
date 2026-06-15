import { get } from 'es-toolkit/compat'
import { z } from 'zod'

import { type ResolveAction } from '#cms'
import {
  type DocumentTypeRegistry,
  type MetaPropsOf,
  resolveStructuralDefaults,
} from '#schema'

import {
  createCachedResolve,
  resolveExternalFields,
} from './resolve-external-fields.js'

export type ResolvedDocumentMeta<TRegistry> = {
  [K in keyof TRegistry]: TRegistry[K] extends { meta: infer TMeta }
    ? { type: K; fields: MetaPropsOf<TMeta> }
    : never
}[keyof TRegistry]

export interface DocumentMetaResolverConfig<TRegistry> {
  registry: TRegistry
  resolve?: ResolveAction
}

export function createDocumentMetaResolver<
  TRegistry extends DocumentTypeRegistry,
>({ registry, resolve }: DocumentMetaResolverConfig<TRegistry>) {
  return async (
    raw: unknown,
  ): Promise<ResolvedDocumentMeta<TRegistry> | undefined> => {
    if (!raw || typeof raw !== 'object') return undefined
    const { type, fields } = raw as { type?: unknown; fields?: unknown }
    if (typeof type !== 'string') return undefined

    const docType = (registry as DocumentTypeRegistry)[type]
    if (!docType) return undefined

    const stored: Record<string, unknown> = {
      ...docType.defaultMeta?.(),
      ...(fields as Record<string, unknown> | null | undefined),
    }
    const merged: Record<string, unknown> = { ...stored }
    resolveStructuralDefaults(
      docType.meta.shape as Record<string, z.ZodType>,
      merged,
    )

    let resolvedFields = merged
    if (resolve) {
      const authored = docType.externalFields.filter(
        (descriptor) =>
          descriptor.path.includes('*') || get(stored, descriptor.path) != null,
      )
      if (authored.length > 0) {
        resolvedFields = await resolveExternalFields(
          merged,
          authored,
          createCachedResolve(resolve),
        )
      }
    }

    return { type, fields: resolvedFields } as ResolvedDocumentMeta<TRegistry>
  }
}
