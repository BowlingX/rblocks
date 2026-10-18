import type { ReactNode } from 'react'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentSchemaInput, ExternalFieldDescriptor } from '#schema'

import { NODE_TYPE_SLOT } from '#cms/document/types.js'
import { resolveOne } from '#cms/external-data/entry.js'
import { externalFieldsOf, scopedFieldPaths } from '#cms/external-data/scope.js'
import { matchesWildcardPath, pathKey } from '#cms/wildcard-paths.js'

import type { StaticNode } from './types.js'

import styles from './renderer.module.css'
import { type PrepareContext, prepareProps } from './resolve-props.js'

/** Refetch targets by field path; null marks a field projected by a `select`, which a server closure cannot carry. */
export type RefetchMaps = Record<
  string,
  Pick<ExternalFieldDescriptor, 'resolver' | 'resolverConfig'> | null
>

export function hasExternalFields(schema: ComponentSchemaInput) {
  return externalFieldsOf(schema).length > 0
}

const targetOf = ({
  select,
  resolver,
  resolverConfig,
}: ExternalFieldDescriptor) => (select ? null : { resolver, resolverConfig })

const schemaMapsCache = new WeakMap<
  ComponentSchemaInput,
  { maps: RefetchMaps; shared: ExternalFieldDescriptor[] }
>()

function schemaRefetchMaps(schema: ComponentSchemaInput) {
  const cached = schemaMapsCache.get(schema)
  if (cached) return cached
  const maps: RefetchMaps = {}
  const shared: ExternalFieldDescriptor[] = []
  const byPath = Map.groupBy(externalFieldsOf(schema), (d) => pathKey(d.path))
  for (const [key, group] of byPath) {
    if (group.length === 1) maps[key] = targetOf(group[0]!)
    else shared.push(...group)
  }
  const result = { maps, shared }
  schemaMapsCache.set(schema, result)
  return result
}

export function buildRefetchMaps(
  schema: ComponentSchemaInput,
  props: Record<string, unknown>,
) {
  const { maps, shared } = schemaRefetchMaps(schema)
  if (shared.length === 0) return maps
  const nodeMaps = { ...maps }
  for (const { descriptor, fieldPath } of scopedFieldPaths(props, shared)) {
    nodeMaps[fieldPath] = targetOf(descriptor)
  }
  return nodeMaps
}

/** Resolves an external field with another input and returns its data; the field state stays as it is. */
export function runRefetch(
  maps: RefetchMaps,
  resolve: ResolveAction,
  fieldPath: string,
  input: Record<string, unknown>,
) {
  const path = fieldPath.split('.')
  const key = Object.keys(maps).find((candidate) =>
    matchesWildcardPath(path, candidate.split('.')),
  )
  const target = key === undefined ? undefined : maps[key]
  if (target === undefined) {
    return Promise.reject(new Error(`No resolver for field "${fieldPath}"`))
  }
  if (target === null) {
    return Promise.reject(
      new Error(`Field "${fieldPath}" cannot be refetched in static render`),
    )
  }
  return resolveOne(resolve, target, input)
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
