import { get, set } from 'es-toolkit/compat'
import { cache, type ReactNode } from 'react'
import {
  type ComponentSchemaInput,
  type ExternalField,
  type ExternalFieldDescriptor,
  getFieldMeta,
  type ResolverContext,
} from '@/lib/schema/cms'
import type { SchemaRegistry } from '../document'
import type { ExternalResolverRegistry } from '../external-data'
import type { ComponentRegistry } from '../renderer'
import {
  getRichTextMetaFromSchema,
  isProseMirrorJson,
  processPropsForRender,
  type RichTextRenderFn,
  renderRichTextJsonToReact,
} from '../richtext'
import type { StaticDocument, StaticNode } from './types'

interface StaticRendererProps<TRegistry extends SchemaRegistry> {
  document: StaticDocument
  registry: ComponentRegistry<TRegistry>
  resolvers?: ExternalResolverRegistry
}

export async function StaticPageRenderer<TRegistry extends SchemaRegistry>({
  document,
  registry,
  resolvers,
}: StaticRendererProps<TRegistry>) {
  const cachedResolvers = resolvers ? createCachedResolvers(resolvers) : null

  if (cachedResolvers) {
    prefetchExternalData(document.root, registry, cachedResolvers)
  }

  const nodes = await Promise.all(
    document.root.map((node) => renderNode(node, registry, cachedResolvers)),
  )

  return <>{nodes}</>
}

const renderStaticRichText: RichTextRenderFn = (
  value,
  _fieldPath,
  fieldSchema,
) => {
  if (!isProseMirrorJson(value)) return undefined
  const meta = fieldSchema ? getFieldMeta(fieldSchema) : undefined
  if (!meta || meta.widget !== 'richtext') return undefined
  const { nodeClasses, singleBlock } = getRichTextMetaFromSchema(fieldSchema)
  return renderRichTextJsonToReact(value, undefined, nodeClasses, singleBlock)
}

async function renderNode<TRegistry extends SchemaRegistry>(
  node: StaticNode,
  registry: ComponentRegistry<TRegistry>,
  cachedResolvers: CachedResolvers | null,
): Promise<ReactNode> {
  if (node.type === '$slot') return null

  const entry = registry[node.type]
  if (!entry) return null

  const { component: Component, schema } = entry

  let processedProps = processPropsForRender(
    node.props,
    schema.props,
    '',
    renderStaticRichText,
  )

  const schemaWithExternal = schema as ComponentSchemaInput & {
    externalFields?: ExternalFieldDescriptor[]
  }
  if (schemaWithExternal.externalFields?.length && cachedResolvers) {
    processedProps = await resolveExternalFields(
      processedProps,
      schemaWithExternal.externalFields,
      cachedResolvers,
    )
  }

  let slots: Record<string, ReactNode> | undefined
  if (schema.slots && node.children.length > 0) {
    slots = {}
    for (const slotNode of node.children) {
      if (slotNode.type === '$slot' && slotNode.slotName) {
        slots[slotNode.slotName] = await Promise.all(
          slotNode.children.map((child) =>
            renderNode(child, registry, cachedResolvers),
          ),
        )
      }
    }
  }

  const props = { ...processedProps, ...(slots && { slots }) }

  return (
    <div key={node.id}>
      {/* @ts-expect-error -- registry types are validated at the call site */}
      <Component {...props} />
    </div>
  )
}

function prefetchExternalData<TRegistry extends SchemaRegistry>(
  nodes: StaticNode[],
  registry: ComponentRegistry<TRegistry>,
  cachedResolvers: CachedResolvers,
) {
  for (const node of nodes) {
    if (node.type === '$slot') {
      prefetchExternalData(node.children, registry, cachedResolvers)
      continue
    }

    const entry = registry[node.type]
    if (!entry) continue

    const schemaWithExternal = entry.schema as ComponentSchemaInput & {
      externalFields?: ExternalFieldDescriptor[]
    }

    if (schemaWithExternal.externalFields?.length) {
      for (const descriptor of schemaWithExternal.externalFields) {
        const resolve = cachedResolvers[descriptor.resolver]
        if (!resolve) continue

        const inputValue = get(node.props, descriptor.path) as
          | Record<string, unknown>
          | undefined
        if (inputValue) {
          resolve(inputValue).catch(() => {})
        }
      }
    }

    if (node.children.length > 0) {
      prefetchExternalData(node.children, registry, cachedResolvers)
    }
  }
}

type CachedResolvers = Record<
  string,
  (input: Record<string, unknown>) => Promise<unknown>
>

function createCachedResolvers(
  resolvers: ExternalResolverRegistry,
): CachedResolvers {
  const cached: CachedResolvers = {}

  for (const [name, resolver] of Object.entries(resolvers)) {
    const cachedResolve = cache(async (inputJson: string) => {
      const input = JSON.parse(inputJson) as Record<string, unknown>
      const context: ResolverContext = {
        signal: AbortSignal.timeout(30_000),
      }
      const results = await resolver([input], context)
      return results[0]
    })

    cached[name] = (input: Record<string, unknown>) =>
      cachedResolve(JSON.stringify(input))
  }

  return cached
}

async function resolveExternalFields(
  props: Record<string, unknown>,
  externalFields: ExternalFieldDescriptor[],
  cachedResolvers: CachedResolvers,
): Promise<Record<string, unknown>> {
  const result = { ...props }

  await Promise.all(
    externalFields.map(async (descriptor) => {
      const resolve = cachedResolvers[descriptor.resolver]
      if (!resolve) return

      const input = get(result, descriptor.path) as
        | Record<string, unknown>
        | undefined
      if (!input) return

      try {
        const data = await resolve(input)
        set(result, descriptor.path, {
          input,
          status: 'resolved',
          data,
          error: undefined,
        } satisfies ExternalField)
      } catch (error) {
        set(result, descriptor.path, {
          input,
          status: 'error',
          data: undefined,
          error,
        } satisfies ExternalField)
      }
    }),
  )

  return result
}
