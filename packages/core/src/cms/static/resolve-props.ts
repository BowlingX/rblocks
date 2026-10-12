import type * as z from 'zod'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { processPropsForRender } from '#cms/richtext/process-props.js'
import {
  collectExternalFields,
  type ExternalFieldDescriptor,
  type MetaPropsOf,
} from '#schema'

import {
  type CachedResolve,
  collectFailures,
  createCachedResolve,
  externalFieldRequests,
  type ResolverFailure,
  resolveExternalFields,
} from './resolve-external-fields.js'
import { resolveRichTextAssets } from './static-richtext.js'

export interface PrepareContext {
  cachedResolve: CachedResolve | null
  resolveDocumentHref?: DocumentHrefResolver
}

/** Stored field values shaped the way a component receives them: richtext rendered with its assets and links, external fields resolved. */
export async function prepareProps(
  props: Record<string, unknown>,
  propsSchema: z.ZodType,
  externalFields: readonly ExternalFieldDescriptor[],
  { cachedResolve, resolveDocumentHref }: PrepareContext,
) {
  const processed = processPropsForRender(
    props,
    propsSchema,
    '',
    await resolveRichTextAssets(
      props,
      propsSchema,
      cachedResolve,
      resolveDocumentHref,
    ),
  )
  if (externalFields.length === 0 || !cachedResolve) return processed
  return resolveExternalFields(
    processed,
    externalFieldRequests(props, [...externalFields]),
    cachedResolve,
    { clone: false },
  )
}

export interface PropsResolverConfig {
  resolve: ResolveAction
  resolveDocumentHref?: DocumentHrefResolver
  /** Called once per call that left fields degraded, with every failure. */
  onFailures?: (failures: ResolverFailure[]) => void
}

/** Shapes values of `schema`, e.g. collection items, like component props, with one resolver request per resolver for all of them. */
export function createPropsResolver<TSchema extends z.ZodObject>(
  schema: TSchema,
  { resolve, resolveDocumentHref, onFailures }: PropsResolverConfig,
) {
  const externalFields = collectExternalFields(schema)
  return async (values: readonly Record<string, unknown>[]) => {
    const context = {
      cachedResolve: createCachedResolve(resolve),
      resolveDocumentHref,
    }
    const prepared = await Promise.all(
      values.map((value) =>
        prepareProps(value, schema, externalFields, context),
      ),
    )
    const failures = values.flatMap((value, index) =>
      collectFailures(
        externalFieldRequests(value, externalFields),
        prepared[index]!,
      ),
    )
    if (failures.length > 0) onFailures?.(failures)
    return prepared as MetaPropsOf<TSchema>[]
  }
}
