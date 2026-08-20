import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentRegistry } from '#cms/renderer/types.js'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'
import { externalFieldsOf } from '#cms/external-data/scope.js'
import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'

import type { StaticDocument, StaticNode } from './types.js'

import {
  type CachedResolve,
  type ResolverFailure,
  createCachedResolve,
  externalFieldRequests,
  failureMessage,
} from './resolve-external-fields.js'
import { richTextAssetRequests } from './static-richtext.js'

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
}

/**
 * Synchronously walks the document and enqueues every external-field and
 * richtext-asset resolver call, so the batch is complete before rendering and
 * failures land in one ledger instead of per-field logs.
 */
export function collectStaticExternalData<TRegistry extends SchemaRegistry>(
  document: StaticDocument,
  registry: ComponentRegistry<TRegistry>,
  resolve: ResolveAction,
) {
  const cachedResolve = createCachedResolve(resolve)
  const tracked: Promise<ResolveFailure | null>[] = []

  const track = (
    nodeId: string,
    resolver: string,
    fieldPath: string,
    input: unknown,
  ) => {
    tracked.push(
      cachedResolve(resolver, input).then(
        () => null,
        (error: unknown) => ({
          resolver,
          nodeId,
          fieldPath,
          message: failureMessage(error),
        }),
      ),
    )
  }

  const walk = (nodes: StaticNode[]) => {
    for (const node of nodes) {
      const entry = registry[node.type]
      if (entry) {
        const fields = externalFieldRequests(
          node.props,
          externalFieldsOf(entry.schema),
        )
        for (const request of fields) {
          track(
            node.id,
            request.descriptor.resolver,
            request.fieldPath,
            request.input,
          )
        }
        for (const request of richTextAssetRequests(
          node.props,
          entry.schema.props,
        )) {
          track(node.id, ASSET_RESOLVER_NAME, request.fieldPath, request.input)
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
