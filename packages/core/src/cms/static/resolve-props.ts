import type * as z from 'zod'

import { pick } from 'es-toolkit'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { DocumentTypeRegistry } from '#schema/document.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { processPropsForRender } from '#cms/richtext/process-props.js'
import {
  mapReferencesAt,
  type ReferenceHop,
  referencesAt,
  splitReferencePath,
} from '#content/collections/field-keys.js'
import { pickSchema } from '#content/pick-schema.js'
import {
  collectExternalFields,
  type ExternalFieldDescriptor,
  type MetaPropsOf,
} from '#schema'
import { ownValue } from '#utils/own-value.js'

import {
  type CachedResolve,
  collectFailures,
  createCachedResolve,
  externalFieldRequests,
  type ResolverFailure,
  resolveExternalFields,
} from './resolve-external-fields.js'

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
  const { resolveRichTextAssets } =
    await import('#cms/static/static-richtext.jsx')
  const requests = cachedResolve
    ? externalFieldRequests(props, [...externalFields])
    : []
  for (const { descriptor, input } of requests) {
    cachedResolve?.(descriptor.resolver, input).catch(() => null)
  }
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
  if (requests.length === 0 || !cachedResolve) return processed
  return resolveExternalFields(processed, requests, cachedResolve, {
    clone: false,
  })
}

export interface PropsResolverConfig {
  resolve: ResolveAction
  /** Shares one batcher across several resolvers, for one `ResolveAction` call per resolver. */
  cachedResolve?: CachedResolve
  resolveDocumentHref?: DocumentHrefResolver
  /** Called once per call that left fields degraded, with every failure. */
  onFailures?: (failures: ResolverFailure[]) => void
}

/** Shapes values of `schema`, e.g. collection items, like component props, with one resolver request per resolver for all of them. */
export function createPropsResolver<TSchema extends z.ZodObject>(
  schema: TSchema,
  {
    resolve,
    resolveDocumentHref,
    onFailures,
    cachedResolve,
  }: PropsResolverConfig,
) {
  const externalFields = collectExternalFields(schema)
  return async (values: readonly Record<string, unknown>[]) => {
    const context = {
      cachedResolve: cachedResolve ?? createCachedResolve(resolve),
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

interface PathNode {
  fields: string[] | undefined
  below: Map<string, { hop: ReferenceHop; node: PathNode }>
}

type PropsItem = { id: string; data: object }

interface NodeItems {
  schema: z.ZodObject
  node: PathNode
  items: Map<string, PropsItem>
}

function addItem(
  byNode: Map<PathNode, NodeItems>,
  node: PathNode,
  schema: z.ZodObject,
  item: PropsItem,
) {
  const entry = byNode.get(node) ?? { schema, node, items: new Map() }
  entry.items.set(item.id, item)
  byNode.set(node, entry)
}

function pathNode(
  collection: CollectionSchema,
  paths: readonly string[] | undefined,
): PathNode {
  const fields: string[] = []
  const below = new Map<string, { hop: ReferenceHop; rest: string[] }>()
  for (const path of paths ?? []) {
    const split = splitReferencePath(collection, path)
    if (!split?.rest) {
      fields.push(path)
      continue
    }
    const known = below.get(split.hop.key)
    below.set(split.hop.key, {
      hop: split.hop,
      rest: [...(known?.rest ?? []), split.rest],
    })
  }
  return {
    fields: paths === undefined ? undefined : fields,
    below: new Map(
      [...below].map(([key, { hop, rest }]) => [
        key,
        { hop, node: pathNode(hop.target, rest) },
      ]),
    ),
  }
}

function collectItems(
  collection: CollectionSchema,
  items: readonly PropsItem[],
  node: PathNode,
  byNode: Map<PathNode, NodeItems>,
) {
  for (const item of items) {
    if (node.fields?.length !== 0) {
      addItem(byNode, node, collection.fields, item)
    }
    for (const { hop, node: child } of node.below.values()) {
      const referenced = referencesAt(item.data, hop.segments).flatMap(
        (reference) => reference.item ?? [],
      )
      collectItems(hop.target, referenced, child, byNode)
    }
  }
}

async function shapeItems(
  byNode: ReadonlyMap<PathNode, NodeItems>,
  config: PropsResolverConfig,
) {
  const cachedResolve =
    config.cachedResolve ?? createCachedResolve(config.resolve)
  const groups = Map.groupBy(byNode.values(), ({ schema, node }) =>
    pickSchema(schema, node.fields),
  )
  const props = new Map<PathNode, ReadonlyMap<string, unknown>>()
  await Promise.all(
    [...groups].map(async ([schema, group]) => {
      const { fields } = group[0]!.node
      const items = new Map(group.flatMap((entry) => [...entry.items]))
      const values = await createPropsResolver(schema, {
        ...config,
        cachedResolve,
      })(
        [...items.values()].map(({ data }) =>
          fields ? pick(data as Record<string, unknown>, fields) : data,
        ) as Record<string, unknown>[],
      )
      const byId = new Map(
        [...items.keys()].map((id, index) => [id, values[index]]),
      )
      for (const entry of group) props.set(entry.node, byId)
    }),
  )
  return props
}

function withProps<T extends PropsItem>(
  item: T,
  node: PathNode,
  props: ReadonlyMap<PathNode, ReadonlyMap<string, unknown>>,
): T {
  const own = props.get(node)
  const data = [...node.below.values()].reduce<unknown>(
    (current, { hop, node: child }) =>
      mapReferencesAt(current, hop.segments, (reference) =>
        reference.item
          ? { ...reference, item: withProps(reference.item, child, props) }
          : reference,
      ),
    item.data,
  )
  return {
    ...item,
    data,
    ...(own?.has(item.id) ? { props: own.get(item.id) } : {}),
  }
}

/**
 * The items with the fields along `paths`, or every field without, shaped like
 * component props under `props` of the holding item, e.g. `author.avatar` on
 * the expanded author. One request per resolver for all of them.
 */
export async function resolveCollectionItems<T extends PropsItem>(
  collection: CollectionSchema,
  items: readonly T[],
  paths: readonly string[] | undefined,
  config: PropsResolverConfig,
) {
  const node = pathNode(collection, paths)
  const byNode = new Map<PathNode, NodeItems>()
  collectItems(collection, items, node, byNode)
  const props = await shapeItems(byNode, config)
  return items.map((item) => withProps(item, node, props))
}

/** Document items with the meta fields `paths`, or every field without, shaped like component props under `props`; items of unknown types stay as they are. */
export async function resolveDocumentItems<
  T extends PropsItem & { type: string | null },
>(
  registry: DocumentTypeRegistry,
  items: readonly T[],
  paths: readonly string[] | undefined,
  config: PropsResolverConfig,
) {
  if (paths?.length === 0) return [...items]
  const nodes = new Map<string, PathNode>()
  const byNode = new Map<PathNode, NodeItems>()
  for (const item of items) {
    if (item.type === null) continue
    const meta = ownValue(registry, item.type)?.meta
    if (!meta) continue
    const node = nodes.get(item.type) ?? {
      fields: paths && [...paths],
      below: new Map(),
    }
    nodes.set(item.type, node)
    addItem(byNode, node, meta, item)
  }
  const props = await shapeItems(byNode, config)
  return items.map((item) => {
    const node = item.type === null ? undefined : nodes.get(item.type)
    return node ? withProps(item, node, props) : item
  })
}
