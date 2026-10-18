import { type ComponentType, type ReactNode, createElement } from 'react'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentRegistry } from '#cms/renderer/types.js'
import type { ComponentSchemaInput } from '#schema'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'
import { resolveOne } from '#cms/external-data/entry.js'
import {
  externalFieldsOf,
  refetchDescriptorAt,
} from '#cms/external-data/scope.js'
import { ownValue } from '#utils/own-value.js'

import type { StaticDocument, StaticNode } from './types.js'

import { writeSlotCounts } from '../renderer/slot-counts.js'
import {
  type ResolveFailure,
  collectStaticExternalData,
} from './external-collect.js'
import {
  groupChildrenBySlot,
  prepareNodeProps,
  slotElement,
} from './render-shared.js'
import { type CachedResolve } from './resolve-external-fields.js'

export interface PrepareStaticRenderOptions<
  TRegistry extends SchemaRegistry = SchemaRegistry,
> {
  document: StaticDocument
  registry: ComponentRegistry<TRegistry>
  resolve?: ResolveAction
  /** Turns a richtext document link into a URL. Defaults to `/<slugPath>`. */
  resolveDocumentHref?: DocumentHrefResolver
}

export interface PreparedStaticRender {
  node: ReactNode
  failures: ResolveFailure[]
}

interface RenderContext<TRegistry extends SchemaRegistry> {
  registry: ComponentRegistry<TRegistry>
  cachedResolve: CachedResolve | null
  resolve?: ResolveAction
  resolveDocumentHref?: DocumentHrefResolver
}

/**
 * Client-side counterpart of `StaticPageRenderer`: resolves every external
 * dependency up front, then emits a plain element tree, so the result mounts
 * fully loaded in one paint.
 */
export async function prepareStaticRender<TRegistry extends SchemaRegistry>({
  document,
  registry,
  resolve,
  resolveDocumentHref,
}: PrepareStaticRenderOptions<TRegistry>): Promise<PreparedStaticRender> {
  const external = resolve
    ? collectStaticExternalData(document, registry, resolve)
    : null
  const node = await renderNodes(document.root, {
    registry,
    cachedResolve: external?.cachedResolve ?? null,
    resolve,
    resolveDocumentHref,
  })
  return { node, failures: external ? await external.failures : [] }
}

function renderNodes<TRegistry extends SchemaRegistry>(
  nodes: StaticNode[],
  context: RenderContext<TRegistry>,
): Promise<ReactNode> {
  return Promise.all(nodes.map((node) => renderNode(node, context)))
}

async function renderNode<TRegistry extends SchemaRegistry>(
  node: StaticNode,
  context: RenderContext<TRegistry>,
): Promise<ReactNode> {
  if (node.type === NODE_TYPE_SLOT) return null
  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return renderNodes(node.children, context)
  }

  const entry = ownValue(context.registry, node.type)
  if (!entry) return null

  const [preparedProps, slots] = await Promise.all([
    prepareNodeProps(node, entry.schema, context),
    entry.schema.slots
      ? renderSlots(node, Object.keys(entry.schema.slots), context)
      : undefined,
  ])
  const props = attachRefetch(
    preparedProps,
    node.props,
    entry.schema,
    context.resolve,
  )

  return createElement(entry.component as ComponentType<object>, {
    ...props,
    ...(slots && { slots }),
    key: node.id,
  })
}

function attachRefetch(
  props: Record<string, unknown>,
  nodeProps: Record<string, unknown>,
  schema: ComponentSchemaInput,
  resolve: ResolveAction | undefined,
) {
  const fields = externalFieldsOf(schema)
  if (!resolve || fields.length === 0) return props
  const refetch = (fieldPath: string, input: Record<string, unknown>) => {
    const descriptor = refetchDescriptorAt(
      nodeProps,
      fields,
      fieldPath.split('.'),
    )
    return descriptor
      ? resolveOne(resolve, descriptor, input)
      : Promise.reject(new Error(`No resolver for field "${fieldPath}"`))
  }
  return { ...props, refetch }
}

async function renderSlots<TRegistry extends SchemaRegistry>(
  node: StaticNode,
  slotNames: string[],
  context: RenderContext<TRegistry>,
) {
  const childrenBySlot = groupChildrenBySlot(node)
  const slots: Record<string, ReactNode> = {}
  const counts: Record<string, number> = {}
  await Promise.all(
    slotNames.map(async (slotName) => {
      const slotChildren = childrenBySlot[slotName] ?? []
      counts[slotName] = slotChildren.length
      slots[slotName] = slotElement(
        slotName,
        slotChildren.length,
        await renderNodes(slotChildren, context),
      )
    }),
  )
  writeSlotCounts(slots, counts)
  return slots
}
