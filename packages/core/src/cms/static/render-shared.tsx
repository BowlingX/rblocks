import type { ReactNode } from 'react'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentSchemaInput } from '#schema'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { NODE_TYPE_SLOT } from '#cms/document/types.js'
import { externalFieldsOf } from '#cms/external-data/scope.js'
import { processPropsForRender } from '#cms/richtext/process-props.js'
import { pathKey } from '#cms/wildcard-paths.js'

import type { StaticNode } from './types.js'

import styles from './renderer.module.css'
import {
  type CachedResolve,
  externalFieldRequests,
  resolveExternalFields,
} from './resolve-external-fields.js'
import { resolveRichTextAssets } from './static-richtext.js'

export interface RefetchMaps {
  resolvers: Record<string, string>
  configs: Record<string, unknown>
}

export function hasExternalFields(schema: ComponentSchemaInput) {
  return externalFieldsOf(schema).length > 0
}

const refetchMapsCache = new WeakMap<ComponentSchemaInput, RefetchMaps>()

export function buildRefetchMaps(schema: ComponentSchemaInput): RefetchMaps {
  const cached = refetchMapsCache.get(schema)
  if (cached) return cached
  const resolvers: Record<string, string> = {}
  const configs: Record<string, unknown> = {}
  for (const descriptor of externalFieldsOf(schema)) {
    const key = pathKey(descriptor.path)
    resolvers[key] = descriptor.resolver
    if (descriptor.resolverConfig != null) {
      configs[key] = descriptor.resolverConfig
    }
  }
  const maps = { resolvers, configs }
  refetchMapsCache.set(schema, maps)
  return maps
}

export async function runRefetch(
  maps: RefetchMaps,
  resolve: ResolveAction,
  fieldPath: string,
  input: Record<string, unknown>,
) {
  const resolverName = maps.resolvers[fieldPath]
  if (!resolverName) throw new Error(`No resolver for field "${fieldPath}"`)
  const config = maps.configs[fieldPath]
  const responses = await resolve([
    {
      resolver: resolverName,
      inputs: [config == null ? input : { value: input, config }],
    },
  ])
  const response = responses[0]
  if (response?.error !== undefined) throw new Error(response.error)
  return response?.data?.[0]
}

export interface PrepareNodeContext {
  cachedResolve: CachedResolve | null
  resolveDocumentHref?: DocumentHrefResolver
}

export async function prepareNodeProps(
  node: StaticNode,
  schema: ComponentSchemaInput,
  { cachedResolve, resolveDocumentHref }: PrepareNodeContext,
): Promise<Record<string, unknown>> {
  const processedProps = processPropsForRender(
    node.props,
    schema.props,
    '',
    await resolveRichTextAssets(
      node.props,
      schema.props,
      cachedResolve,
      resolveDocumentHref,
    ),
  )

  const externalFields = externalFieldsOf(schema)
  if (externalFields.length === 0 || !cachedResolve) return processedProps
  return resolveExternalFields(
    processedProps,
    externalFieldRequests(node.props, externalFields),
    cachedResolve,
    { clone: false },
  )
}

export function groupChildrenBySlot(node: StaticNode) {
  const childrenBySlot: Record<string, StaticNode[]> = {}
  for (const slotNode of node.children) {
    if (slotNode.type === NODE_TYPE_SLOT && slotNode.slotName) {
      childrenBySlot[slotNode.slotName] = slotNode.children
    }
  }
  return childrenBySlot
}

export function slotElement(
  slotName: string,
  count: number,
  children: ReactNode,
) {
  return (
    <div
      data-slot={slotName}
      data-slot-count={count}
      className={styles['slot']}
    >
      {children}
    </div>
  )
}
