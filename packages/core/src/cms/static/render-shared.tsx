import type { ReactNode } from 'react'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentSchemaInput, ExternalFieldSelect } from '#schema'

import { NODE_TYPE_SLOT } from '#cms/document/types.js'
import { responseDataAt } from '#cms/external-data/entry.js'
import { externalFieldsOf } from '#cms/external-data/scope.js'
import { matchesWildcardPath, pathKey } from '#cms/wildcard-paths.js'

import type { StaticNode } from './types.js'

import styles from './renderer.module.css'
import { type PrepareContext, prepareProps } from './resolve-props.js'

export interface RefetchMaps {
  resolvers: Record<string, string>
  configs: Record<string, unknown>
  /** Fields whose data is projected by a `select`, which a server closure cannot carry. */
  selected: string[]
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
  const selected: string[] = []
  for (const descriptor of externalFieldsOf(schema)) {
    const key = pathKey(descriptor.path)
    resolvers[key] = descriptor.resolver
    if (descriptor.resolverConfig != null) {
      configs[key] = descriptor.resolverConfig
    }
    if (descriptor.select) selected.push(key)
  }
  const maps = { resolvers, configs, selected }
  refetchMapsCache.set(schema, maps)
  return maps
}

/** The descriptor of the external field at `fieldPath`, array items included. */
export function refetchDescriptor(
  schema: ComponentSchemaInput,
  fieldPath: string,
) {
  const path = fieldPath.split('.')
  return externalFieldsOf(schema).find((descriptor) =>
    matchesWildcardPath(path, descriptor.path),
  )
}

/** Resolves an external field with another input and returns its data; the field state stays as it is. */
export async function runRefetch(
  maps: RefetchMaps,
  resolve: ResolveAction,
  fieldPath: string,
  input: Record<string, unknown>,
  select?: ExternalFieldSelect,
) {
  const path = fieldPath.split('.')
  const key = Object.keys(maps.resolvers).find((candidate) =>
    matchesWildcardPath(path, candidate.split('.')),
  )
  if (key === undefined) throw new Error(`No resolver for field "${fieldPath}"`)
  if (!select && maps.selected.includes(key)) {
    throw new Error(`Field "${fieldPath}" cannot be refetched in static render`)
  }
  const config = maps.configs[key]
  const responses = await resolve([
    {
      resolver: maps.resolvers[key]!,
      inputs: [config == null ? input : { value: input, config }],
    },
  ])
  const data = responseDataAt(responses[0], 0)
  return select ? select(data, input) : data
}

export type PrepareNodeContext = PrepareContext

export function prepareNodeProps(
  node: StaticNode,
  schema: ComponentSchemaInput,
  context: PrepareNodeContext,
) {
  return prepareProps(
    node.props,
    schema.props,
    externalFieldsOf(schema),
    context,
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
