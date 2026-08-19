import { type ReactNode } from 'react'

import type { ResolveAction } from '#cms/external-data/types.js'
import type { ComponentRegistry } from '#cms/renderer/types.js'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type SchemaRegistry,
} from '#cms/document/types.js'
import { externalFieldsOf } from '#cms/external-data/scope.js'
import { processPropsForRender } from '#cms/richtext/process-props.js'
import { pathKey } from '#cms/wildcard-paths.js'

import type { StaticDocument, StaticNode } from './types.js'

import { writeSlotCounts } from '../renderer/slot-counts.js'
import {
  type StaticExternalData,
  collectStaticExternalData,
} from './external-collect.js'
import styles from './renderer.module.css'
import {
  type CachedResolve,
  externalFieldRequests,
  resolveExternalFields,
} from './resolve-external-fields.js'
import { resolveRichTextAssets } from './static-richtext.js'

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

  let processedProps = processPropsForRender(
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
  if (externalFields.length > 0 && cachedResolve) {
    processedProps = await resolveExternalFields(
      processedProps,
      externalFieldRequests(
        node.props as Record<string, unknown>,
        externalFields,
      ),
      cachedResolve,
      { clone: false },
    )
  }

  if (externalFields.length > 0 && resolve) {
    const fieldResolverMap: Record<string, string> = {}
    const fieldConfigMap: Record<string, unknown> = {}
    for (const descriptor of externalFields) {
      const key = pathKey(descriptor.path)
      fieldResolverMap[key] = descriptor.resolver
      if (descriptor.resolverConfig != null) {
        fieldConfigMap[key] = descriptor.resolverConfig
      }
    }
    const boundResolve = resolve

    const refetch = async (
      fieldPath: string,
      input: Record<string, unknown>,
    ) => {
      'use server'
      const resolverName = fieldResolverMap[fieldPath]
      if (!resolverName) throw new Error(`No resolver for field "${fieldPath}"`)
      const config = fieldConfigMap[fieldPath]
      const responses = await boundResolve([
        {
          resolver: resolverName,
          inputs: [config == null ? input : { value: input, config }],
        },
      ])
      const response = responses[0]
      if (response?.error !== undefined) throw new Error(response.error)
      return response?.data?.[0]
    }
    processedProps = { ...processedProps, refetch }
  }

  let slots: Record<string, ReactNode> | undefined
  if (schema.slots) {
    const childrenBySlot: Record<string, StaticNode[]> = {}
    for (const slotNode of node.children) {
      if (slotNode.type === NODE_TYPE_SLOT && slotNode.slotName) {
        childrenBySlot[slotNode.slotName] = slotNode.children
      }
    }
    slots = {}
    const counts: Record<string, number> = {}
    for (const slotName of Object.keys(schema.slots)) {
      const slotChildren = childrenBySlot[slotName] ?? []
      counts[slotName] = slotChildren.length
      slots[slotName] = (
        <div
          data-slot={slotName}
          data-slot-count={slotChildren.length}
          className={styles['slot']}
        >
          {slotChildren.map((child) => (
            <NodeRenderer
              key={child.id}
              node={child}
              registry={registry}
              cachedResolve={cachedResolve}
              resolve={resolve}
              resolveDocumentHref={resolveDocumentHref}
            />
          ))}
        </div>
      )
    }
    writeSlotCounts(slots, counts)
  }

  const props = { ...processedProps, ...(slots && { slots }) }

  // @ts-expect-error -- registry types are validated at the call site
  return <Component {...props} />
}
