import type { ReactNode } from 'react'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentSchemaInput, ExternalFieldDescriptor } from '#schema'

import { NODE_TYPE_SLOT } from '#cms/document/types.js'
import { responseDataAt, wrapResolverInput } from '#cms/external-data/entry.js'
import { externalFieldsOf, scopedFieldPaths } from '#cms/external-data/scope.js'
import { matchesWildcardPath, pathKey } from '#cms/wildcard-paths.js'
import { ownValue } from '#utils/own-value.js'

import type { StaticNode } from './types.js'

import styles from './renderer.module.css'
import { type PrepareContext, prepareProps } from './resolve-props.js'

export interface RefetchMaps {
  resolvers: Record<string, string>
  configs: Record<string, unknown>
  /** Fields projected by a `select`, which a server closure cannot carry. */
  selected: string[]
}

export function hasExternalFields(schema: ComponentSchemaInput) {
  return externalFieldsOf(schema).length > 0
}

function addTarget(
  maps: RefetchMaps,
  key: string,
  descriptor: ExternalFieldDescriptor,
) {
  maps.resolvers[key] = descriptor.resolver
  if (descriptor.resolverConfig != null) {
    maps.configs[key] = descriptor.resolverConfig
  }
  if (descriptor.select) maps.selected.push(key)
}

const schemaMapsCache = new WeakMap<
  ComponentSchemaInput,
  { maps: RefetchMaps; shared: ExternalFieldDescriptor[] }
>()

function schemaRefetchMaps(schema: ComponentSchemaInput) {
  const cached = schemaMapsCache.get(schema)
  if (cached) return cached
  const maps: RefetchMaps = { resolvers: {}, configs: {}, selected: [] }
  const shared: ExternalFieldDescriptor[] = []
  const byPath = Map.groupBy(externalFieldsOf(schema), (d) => pathKey(d.path))
  for (const [key, group] of byPath) {
    if (group.length === 1) addTarget(maps, key, group[0]!)
    else shared.push(...group)
  }
  const result = { maps, shared }
  schemaMapsCache.set(schema, result)
  return result
}

/**
 * Refetch targets by field path, shared by every node of a schema. Paths that
 * several union options declare get the node's in-scope option per item.
 */
export function buildRefetchMaps(
  schema: ComponentSchemaInput,
  props: Record<string, unknown>,
) {
  const { maps, shared } = schemaRefetchMaps(schema)
  if (shared.length === 0) return maps
  const nodeMaps: RefetchMaps = {
    resolvers: { ...maps.resolvers },
    configs: { ...maps.configs },
    selected: [...maps.selected],
  }
  for (const { descriptor, fieldPath } of scopedFieldPaths(props, shared)) {
    addTarget(nodeMaps, fieldPath, descriptor)
  }
  return nodeMaps
}

/** Resolves an external field with another input and returns its data; the field state stays as it is. */
export async function runRefetch(
  maps: RefetchMaps,
  resolve: ResolveAction,
  fieldPath: string,
  input: Record<string, unknown>,
) {
  const path = fieldPath.split('.')
  const key = Object.keys(maps.resolvers).find((candidate) =>
    matchesWildcardPath(path, candidate.split('.')),
  )
  if (key === undefined) throw new Error(`No resolver for field "${fieldPath}"`)
  if (maps.selected.includes(key)) {
    throw new Error(`Field "${fieldPath}" cannot be refetched in static render`)
  }
  const resolverConfig = ownValue(maps.configs, key)
  const responses = await resolve([
    {
      resolver: maps.resolvers[key]!,
      inputs: [wrapResolverInput({ resolverConfig }, input)],
    },
  ])
  return responseDataAt(responses[0], 0)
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
