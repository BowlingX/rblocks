import { get } from 'es-toolkit/compat'
import { z } from 'zod'

import { type ResolveAction } from '#cms'
import {
  type DocumentTypeRegistry,
  type ExternalField,
  type ExternalFieldDescriptor,
  type MetaPropsOf,
  resolveStructuralDefaults,
} from '#schema'

import {
  createCachedResolve,
  type ExternalFieldRequest,
  externalFieldRequests,
  failureMessage,
  type ResolverFailure,
  resolveExternalFields,
} from './resolve-external-fields.js'

export type ResolvedDocumentMeta<TRegistry> = {
  [K in keyof TRegistry]: TRegistry[K] extends { meta: infer TMeta }
    ? { type: K; fields: MetaPropsOf<TMeta> }
    : never
}[keyof TRegistry]

/** A meta field's resolver failure; meta has no node, so no `nodeId`. */
export type MetaResolveFailure = ResolverFailure

export interface DocumentMetaResolverConfig<TRegistry> {
  registry: TRegistry
  resolve?: ResolveAction
  /** Called once per resolution that left fields degraded, with every failure. */
  onFailures?: (failures: MetaResolveFailure[]) => void
}

async function resolveMetaExternalFields(
  merged: Record<string, unknown>,
  stored: Record<string, unknown>,
  externalFields: ExternalFieldDescriptor[],
  resolve: ResolveAction,
  onFailures: ((failures: MetaResolveFailure[]) => void) | undefined,
): Promise<Record<string, unknown>> {
  const authored = externalFields.filter(
    (descriptor) =>
      descriptor.path.includes('*') || get(stored, descriptor.path) != null,
  )
  const requests = externalFieldRequests(merged, authored)
  if (requests.length === 0) return merged

  const resolved = await resolveExternalFields(
    merged,
    requests,
    createCachedResolve(resolve),
  )
  if (onFailures) {
    const failures = collectFailures(requests, resolved)
    if (failures.length > 0) onFailures(failures)
  }
  return resolved
}

function collectFailures(
  requests: ExternalFieldRequest[],
  resolved: Record<string, unknown>,
): MetaResolveFailure[] {
  return requests.flatMap(({ descriptor, path, fieldPath }) => {
    const entry = get(resolved, path) as ExternalField | undefined
    if (entry?.status !== 'error') return []
    return [
      {
        resolver: descriptor.resolver,
        fieldPath,
        message: failureMessage(entry.error),
      },
    ]
  })
}

export function createDocumentMetaResolver<
  TRegistry extends DocumentTypeRegistry,
>({ registry, resolve, onFailures }: DocumentMetaResolverConfig<TRegistry>) {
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

    const resolvedFields = resolve
      ? await resolveMetaExternalFields(
          merged,
          stored,
          docType.externalFields,
          resolve,
          onFailures,
        )
      : merged

    return { type, fields: resolvedFields } as ResolvedDocumentMeta<TRegistry>
  }
}
