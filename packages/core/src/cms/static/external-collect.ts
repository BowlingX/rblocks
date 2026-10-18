import type * as z from 'zod'

import { SpanStatusCode, type SpanContext } from '@opentelemetry/api'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentRegistry } from '#cms/renderer/types.js'
import type { ExternalFieldDescriptor } from '#schema'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'
import { externalFieldsOf } from '#cms/external-data/scope.js'
import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'
import { getTracer, traceEvent, recordError } from '#observability'
import { failureMessage } from '#utils/failure-message.js'
import { ownValue } from '#utils/own-value.js'

import type { StaticDocument, StaticNode } from './types.js'

import {
  type CachedResolve,
  type ResolverFailure,
  createCachedResolve,
  externalFieldRequests,
} from './resolve-external-fields.js'
import { richTextAssetRequests } from './static-richtext.js'

function enqueuePropsRequests(
  props: Record<string, unknown>,
  schema: z.ZodType,
  externalFields: readonly ExternalFieldDescriptor[],
  cachedResolve: CachedResolve,
) {
  const call = (resolver: string, fieldPath: string, input: unknown) => ({
    resolver,
    fieldPath,
    pending: cachedResolve(resolver, input),
  })
  return [
    ...externalFieldRequests(props, [...externalFields]).map((request) =>
      call(request.descriptor.resolver, request.fieldPath, request.input),
    ),
    ...richTextAssetRequests(props, schema).map((request) =>
      call(ASSET_RESOLVER_NAME, request.fieldPath, request.input),
    ),
  ]
}

/** One resolver call that rejected during static external-data collection. */
export interface ResolveFailure extends ResolverFailure {
  nodeId: string
}

/**
 * Handle over a static render's external-data batch: the shared resolve cache
 * the renderer consumes, plus `failures`, settling with every resolver
 * failure once all tracked calls finished.
 */
export interface StaticExternalData {
  cachedResolve: CachedResolve
  failures: Promise<ResolveFailure[]>
  spanContext?: SpanContext
}

/**
 * Synchronously walks the document and enqueues every external-field and
 * richtext-asset resolver call, so the batch is complete before rendering and
 * failures land in one ledger instead of per-field logs.
 */
function collectData<TRegistry extends SchemaRegistry>(
  document: StaticDocument,
  registry: ComponentRegistry<TRegistry>,
  resolve: ResolveAction,
) {
  const cachedResolve = createCachedResolve(resolve)
  const tracked: Promise<ResolveFailure | null>[] = []

  const walk = (nodes: StaticNode[]) => {
    for (const node of nodes) {
      const entry = ownValue(registry, node.type)
      if (entry) {
        const calls = enqueuePropsRequests(
          node.props,
          entry.schema.props,
          externalFieldsOf(entry.schema),
          cachedResolve,
        )
        for (const { resolver, fieldPath, pending } of calls) {
          traceEvent('rblocks.node.external_field', {
            'rblocks.node.id': node.id,
            'rblocks.field.path': fieldPath,
            'rblocks.resolver.name': resolver,
          })
          tracked.push(
            pending.then(
              () => null,
              (error: unknown) => ({
                resolver,
                nodeId: node.id,
                fieldPath,
                message: failureMessage(error),
              }),
            ),
          )
        }
      } else if (
        node.type !== NODE_TYPE_SLOT &&
        node.type !== NODE_TYPE_SYMBOL_REF
      ) {
        continue
      }
      walk(node.children)
    }
  }
  walk(document.root)

  const failures = Promise.all(tracked).then((entries) =>
    entries.filter((entry) => entry !== null),
  )
  return { cachedResolve, failures }
}

export function collectStaticExternalData<TRegistry extends SchemaRegistry>(
  document: StaticDocument,
  registry: ComponentRegistry<TRegistry>,
  resolve: ResolveAction,
): StaticExternalData {
  return getTracer().startActiveSpan('rblocks.external.collect', (span) => {
    try {
      const result = collectData(document, registry, resolve)
      return {
        cachedResolve: result.cachedResolve,
        spanContext: span.spanContext(),
        failures: result.failures
          .then((failures) => {
            span.setAttribute('rblocks.resolver.error_count', failures.length)
            if (failures.length > 0)
              span.setStatus({ code: SpanStatusCode.ERROR })
            return failures
          })
          .finally(() => span.end()),
      }
    } catch (error) {
      recordError(span, error)
      span.end()
      throw error
    }
  })
}
