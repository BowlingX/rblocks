import { type ReactNode } from 'react'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentRegistry } from '#cms/renderer/types.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'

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
  const cachedResolve = externalData?.cachedResolve ?? null

  return (
    <>
      {document.root.map((node) => (
        <NodeRenderer
          key={node.id}
          node={node}
          registry={registry}
          cachedResolve={cachedResolve}
          resolve={resolve}
          resolveDocumentHref={resolveDocumentHref}
        />
      ))}
    </>
  )
}

interface NodeRendererProps<TRegistry extends SchemaRegistry> {
  node: StaticNode
  registry: ComponentRegistry<TRegistry>
  cachedResolve: CachedResolve | null
  resolve?: ResolveAction
  resolveDocumentHref?: DocumentHrefResolver
}

async function NodeRenderer<TRegistry extends SchemaRegistry>({
  node,
  registry,
  cachedResolve,
  resolve,
  resolveDocumentHref,
}: NodeRendererProps<TRegistry>) {
  if (node.type === NODE_TYPE_SLOT) return null

  // `$symbol-ref` is inlined by the backend resolver into `node.children`;
  // it has no component of its own, so render the children directly.
  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return (
      <>
        {node.children.map((child) => (
          <NodeRenderer
            key={child.id}
            node={child}
            registry={registry}
            cachedResolve={cachedResolve}
            resolve={resolve}
            resolveDocumentHref={resolveDocumentHref}
          />
        ))}
      </>
    )
  }

  const entry = registry[node.type]
  if (!entry) return null

  const { component: Component, schema } = entry

  let processedProps = await prepareNodeProps(node, schema, {
    cachedResolve,
    resolveDocumentHref,
  })

  if (hasExternalFields(schema) && resolve) {
    const maps = buildRefetchMaps(schema)
    const boundResolve = resolve

    const refetch = async (
      fieldPath: string,
      input: Record<string, unknown>,
    ) => {
      'use server'
      return await runRefetch(maps, boundResolve, fieldPath, input)
    }
    processedProps = { ...processedProps, refetch }
  }

  let slots: Record<string, ReactNode> | undefined
  if (schema.slots) {
    const childrenBySlot = groupChildrenBySlot(node)
    slots = {}
    const counts: Record<string, number> = {}
    for (const slotName of Object.keys(schema.slots)) {
      const slotChildren = childrenBySlot[slotName] ?? []
      counts[slotName] = slotChildren.length
      slots[slotName] = slotElement(
        slotName,
        slotChildren.length,
        slotChildren.map((child) => (
          <NodeRenderer
            key={child.id}
            node={child}
            registry={registry}
            cachedResolve={cachedResolve}
            resolve={resolve}
            resolveDocumentHref={resolveDocumentHref}
          />
        )),
      )
    }
    writeSlotCounts(slots, counts)
  }

  const props = { ...processedProps, ...(slots && { slots }) }

  // @ts-expect-error -- registry types are validated at the call site
  return <Component {...props} />
}
