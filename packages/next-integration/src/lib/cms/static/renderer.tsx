import { cache, type ReactNode } from 'react'
import {
  type ComponentSchemaInput,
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

function renderStaticRichText(
  value: unknown,
  _fieldPath: string,
  fieldSchema: import('zod').ZodTypeAny | undefined,
): ReactNode | undefined {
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
    <div key={node.id} data-type={node.type}>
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

        let inputValue: unknown = node.props
        for (const segment of descriptor.path) {
          if (inputValue == null || typeof inputValue !== 'object') {
            inputValue = undefined
            break
          }
          inputValue = (inputValue as Record<string, unknown>)[segment]
        }

        if (
          inputValue != null &&
          typeof inputValue === 'object' &&
          !Array.isArray(inputValue)
        ) {
          resolve(inputValue as Record<string, unknown>).catch(() => {})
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
      const results = await resolver([{ nodeId: '', path: [], input }], context)
      return results[0]?.data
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
      const resolverName = descriptor.resolver
      const resolve = cachedResolvers[resolverName]
      if (!resolve) return

      let inputValue: unknown = result
      for (const segment of descriptor.path) {
        if (inputValue == null || typeof inputValue !== 'object') {
          inputValue = undefined
          break
        }
        inputValue = (inputValue as Record<string, unknown>)[segment]
      }

      if (
        inputValue == null ||
        typeof inputValue !== 'object' ||
        Array.isArray(inputValue)
      ) {
        return
      }

      const input = inputValue as Record<string, unknown>

      let current: Record<string, unknown> = result
      for (let i = 0; i < descriptor.path.length - 1; i++) {
        const segment = descriptor.path[i]
        if (current[segment] && typeof current[segment] === 'object') {
          current[segment] = {
            ...(current[segment] as Record<string, unknown>),
          }
          current = current[segment] as Record<string, unknown>
        } else {
          return
        }
      }

      const lastSegment = descriptor.path[descriptor.path.length - 1]

      try {
        const data = await resolve(input)
        current[lastSegment] = {
          input,
          status: 'resolved' as const,
          data,
          error: undefined,
        }
      } catch (error) {
        current[lastSegment] = {
          input,
          status: 'error' as const,
          data: undefined,
          error,
        }
      }
    }),
  )

  return result
}
