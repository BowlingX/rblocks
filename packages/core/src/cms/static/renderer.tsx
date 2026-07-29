import { type ReactNode } from 'react'

import { get } from 'es-toolkit/compat'

import {
  type ComponentRegistry,
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
} from '#cms'
import {
  type ResolveAction,
  type SchemaRegistry,
  expandWildcardPaths,
  isDescriptorInScope,
  pathKey,
  processPropsForRender,
  wrapResolverInput,
} from '#cms'
import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'
import {
  type ComponentSchemaInput,
  type ExternalFieldDescriptor,
} from '#schema'

import type { StaticDocument, StaticNode } from './types.js'

import { writeSlotCounts } from '../renderer/slot-counts.js'
import styles from './renderer.module.css'
import {
  type CachedResolve,
  createCachedResolve,
  resolveExternalFields,
} from './resolve-external-fields.js'
import {
  resolveRichTextAssets,
  richTextAssetRequests,
} from './static-richtext.js'

interface StaticRendererProps<TRegistry extends SchemaRegistry> {
  document: StaticDocument
  registry: ComponentRegistry<TRegistry>
  resolve?: ResolveAction
}

export function StaticPageRenderer<TRegistry extends SchemaRegistry>({
  document,
  registry,
  resolve,
}: StaticRendererProps<TRegistry>) {
  const cachedResolve = resolve ? createCachedResolve(resolve) : null

  // One synchronous pass, so every asset joins the same batch.
  if (cachedResolve) {
    prefetchExternalData(document.root, registry, cachedResolve)
  }

  return (
    <>
      {document.root.map((node) => (
        <NodeRenderer
          key={node.id}
          node={node}
          registry={registry}
          cachedResolve={cachedResolve}
          resolve={resolve}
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
}

async function NodeRenderer<TRegistry extends SchemaRegistry>({
  node,
  registry,
  cachedResolve,
  resolve,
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
    await resolveRichTextAssets(node.props, schema.props, cachedResolve),
  )

  const schemaWithExternal = schema as ComponentSchemaInput & {
    externalFields?: ExternalFieldDescriptor[]
  }
  const externalFields = schemaWithExternal.externalFields
  if (externalFields?.length && cachedResolve) {
    processedProps = await resolveExternalFields(
      processedProps,
      externalFields,
      cachedResolve,
    )
  }

  if (externalFields?.length && resolve) {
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
            />
          ))}
        </div>
      )
    }
    writeSlotCounts(slots, counts)
  }

  const props = { ...processedProps, ...(slots && { slots }) }

  return (
    <div>
      {/* @ts-expect-error -- registry types are validated at the call site */}
      <Component {...props} />
    </div>
  )
}

function prefetchExternalData<TRegistry extends SchemaRegistry>(
  nodes: StaticNode[],
  registry: ComponentRegistry<TRegistry>,
  cachedResolve: CachedResolve,
) {
  for (const node of nodes) {
    if (node.type === NODE_TYPE_SLOT || node.type === NODE_TYPE_SYMBOL_REF) {
      prefetchExternalData(node.children, registry, cachedResolve)
      continue
    }

    const entry = registry[node.type]
    if (!entry) continue

    const schemaWithExternal = entry.schema as ComponentSchemaInput & {
      externalFields?: ExternalFieldDescriptor[]
    }

    if (schemaWithExternal.externalFields?.length) {
      const props = node.props as Record<string, unknown>
      for (const descriptor of schemaWithExternal.externalFields) {
        if (!isDescriptorInScope(props, descriptor)) continue
        const concretePaths = expandWildcardPaths(props, descriptor.path)
        for (const path of concretePaths) {
          const inputValue = get(node.props, path) as
            | Record<string, unknown>
            | undefined
          if (inputValue) {
            cachedResolve(
              descriptor.resolver,
              wrapResolverInput(descriptor, inputValue),
            ).catch(() => {})
          }
        }
      }
    }

    for (const { input } of richTextAssetRequests(
      node.props as Record<string, unknown>,
      entry.schema.props,
    )) {
      cachedResolve(ASSET_RESOLVER_NAME, input).catch(() => {})
    }

    if (node.children.length > 0) {
      prefetchExternalData(node.children, registry, cachedResolve)
    }
  }
}
