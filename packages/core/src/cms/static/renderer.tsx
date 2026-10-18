import { type ReactNode } from 'react'

import { isSpanContextValid, type SpanContext } from '@opentelemetry/api'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentRegistry } from '#cms/renderer/types.js'
import type { ComponentSchemaInput } from '#schema'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'
import { withSpan } from '#observability'
import { ownValue } from '#utils/own-value.js'

import type { StaticDocument, StaticNode } from './types.js'

import { writeSlotCounts } from '../renderer/slot-counts.js'
import {
  type StaticExternalData,
  collectStaticExternalData,
} from './external-collect.js'
import {
  buildRefetchMaps,
  hasExternalFields,
  groupChildrenBySlot,
  prepareNodeProps,
  runRefetch,
  slotElement,
} from './render-shared.js'
import { type CachedResolve } from './resolve-external-fields.js'

interface StaticRendererProps<TRegistry extends SchemaRegistry> {
  document: StaticDocument
  registry: ComponentRegistry<TRegistry>
  resolve?: ResolveAction
  external?: StaticExternalData
  /** Turns a richtext document link into a URL. Defaults to `/<slugPath>`. */
  resolveDocumentHref?: DocumentHrefResolver
}

export function StaticPageRenderer<TRegistry extends SchemaRegistry>({
  document,
  registry,
  resolve,
  external,
  resolveDocumentHref,
}: StaticRendererProps<TRegistry>) {
  const externalData =
    external ??
    (resolve ? collectStaticExternalData(document, registry, resolve) : null)

  return (
    <>
      {renderNodes(document.root, {
        registry,
        cachedResolve: externalData?.cachedResolve ?? null,
        externalSpan: externalData?.spanContext,
        resolve,
        resolveDocumentHref,
      })}
    </>
  )
}

interface RenderContext<TRegistry extends SchemaRegistry> {
  registry: ComponentRegistry<TRegistry>
  cachedResolve: CachedResolve | null
  externalSpan?: SpanContext
  resolve?: ResolveAction
  resolveDocumentHref?: DocumentHrefResolver
}

function renderNodes<TRegistry extends SchemaRegistry>(
  nodes: StaticNode[],
  context: RenderContext<TRegistry>,
) {
  return nodes.map((node) => (
    <NodeRenderer key={node.id} node={node} context={context} />
  ))
}

function withRefetch(
  props: Record<string, unknown>,
  nodeProps: Record<string, unknown>,
  schema: ComponentSchemaInput,
  resolve: ResolveAction | undefined,
) {
  if (!resolve || !hasExternalFields(schema)) return props
  const maps = buildRefetchMaps(schema, nodeProps)
  const refetch = async (fieldPath: string, input: Record<string, unknown>) => {
    'use server'
    return await runRefetch(maps, resolve, fieldPath, input)
  }
  return { ...props, refetch }
}

function renderSlots<TRegistry extends SchemaRegistry>(
  node: StaticNode,
  slotNames: string[],
  context: RenderContext<TRegistry>,
) {
  const childrenBySlot = groupChildrenBySlot(node)
  const slots: Record<string, ReactNode> = {}
  const counts: Record<string, number> = {}
  for (const slotName of slotNames) {
    const slotChildren = childrenBySlot[slotName] ?? []
    counts[slotName] = slotChildren.length
    slots[slotName] = slotElement(
      slotName,
      slotChildren.length,
      renderNodes(slotChildren, context),
    )
  }
  writeSlotCounts(slots, counts)
  return slots
}

function NodeRenderer<TRegistry extends SchemaRegistry>({
  node,
  context,
}: {
  node: StaticNode
  context: RenderContext<TRegistry>
}) {
  if (node.type === NODE_TYPE_SLOT) return null

  // `$symbol-ref` is inlined by the backend resolver into `node.children`;
  // it has no component of its own, so render the children directly.
  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return <>{renderNodes(node.children, context)}</>
  }

  const entry = ownValue(context.registry, node.type)
  return entry ? (
    <ComponentNodeRenderer node={node} entry={entry} context={context} />
  ) : null
}

async function ComponentNodeRenderer<TRegistry extends SchemaRegistry>({
  node,
  entry: { component: Component, schema },
  context,
}: {
  node: StaticNode
  entry: ComponentRegistry<TRegistry>[string]
  context: RenderContext<TRegistry>
}) {
  return await withSpan(
    'rblocks.node.prepare',
    {
      'rblocks.node.id': node.id,
      'rblocks.node.type': node.type,
    },
    async () => {
      const processedProps = await prepareNodeProps(node, schema, context)
      const slots =
        schema.slots && renderSlots(node, Object.keys(schema.slots), context)
      const props = {
        ...withRefetch(processedProps, node.props, schema, context.resolve),
        ...(slots && { slots }),
      }

      // @ts-expect-error -- registry types are validated at the call site
      return <Component {...props} />
    },
    {
      links:
        context.externalSpan && isSpanContextValid(context.externalSpan)
          ? [{ context: context.externalSpan }]
          : [],
    },
  )
}
