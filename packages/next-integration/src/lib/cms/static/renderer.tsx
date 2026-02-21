import { get, set } from 'es-toolkit/compat'
import { cache, type ReactNode } from 'react'
import {
  type ComponentSchemaInput,
  type ExternalField,
  type ExternalFieldDescriptor,
  getFieldMeta,
} from '@/lib/schema/cms'
import type { SchemaRegistry } from '../document'
import type { ResolveAction } from '../external-data'
import type { ComponentRegistry } from '../renderer'
import {
  getRichTextMetaFromSchema,
  isProseMirrorJson,
  processPropsForRender,
  type RichTextRenderFn,
  renderRichTextJsonToReact,
} from '../richtext'
import { expandWildcardPaths, pathKey } from '../wildcard-paths'
import type { StaticDocument, StaticNode } from './types'

interface StaticRendererProps<TRegistry extends SchemaRegistry> {
  document: StaticDocument
  registry: ComponentRegistry<TRegistry>
  resolve?: ResolveAction
}

export async function StaticPageRenderer<TRegistry extends SchemaRegistry>({
  document,
  registry,
  resolve,
}: StaticRendererProps<TRegistry>) {
  const cachedResolve = resolve ? createCachedResolve(resolve) : null

  if (cachedResolve) {
    prefetchExternalData(document.root, registry, cachedResolve)
  }

  const nodes = await Promise.all(
    document.root.map((node) =>
      renderNode(node, registry, cachedResolve, resolve),
    ),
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
  cachedResolve: CachedResolve | null,
  resolve?: ResolveAction,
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
    for (const descriptor of externalFields) {
      fieldResolverMap[pathKey(descriptor.path)] = descriptor.resolver
    }
    const boundResolve = resolve

    async function refetch(fieldPath: string, input: Record<string, unknown>) {
      'use server'
      const resolverName = fieldResolverMap[fieldPath]
      if (!resolverName) throw new Error(`No resolver for field "${fieldPath}"`)
      const responses = await boundResolve([
        { resolver: resolverName, inputs: [input] },
      ])
      const response = responses[0]
      if (response.error !== undefined) throw new Error(response.error)
      return response.data?.[0]
    }
    processedProps = { ...processedProps, refetch }
  }

  let slots: Record<string, ReactNode> | undefined
  if (schema.slots && node.children.length > 0) {
    slots = {}
    for (const slotNode of node.children) {
      if (slotNode.type === '$slot' && slotNode.slotName) {
        slots[slotNode.slotName] = await Promise.all(
          slotNode.children.map((child) =>
            renderNode(child, registry, cachedResolve, resolve),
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

function isDescriptorInScope(
  props: Record<string, unknown>,
  descriptor: ExternalFieldDescriptor,
): boolean {
  if (!descriptor.scope) return true
  return (
    get(props, descriptor.scope.discriminatorPath) ===
    descriptor.scope.discriminatorValue
  )
}

function prefetchExternalData<TRegistry extends SchemaRegistry>(
  nodes: StaticNode[],
  registry: ComponentRegistry<TRegistry>,
  cachedResolve: CachedResolve,
) {
  for (const node of nodes) {
    if (node.type === '$slot') {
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
            cachedResolve(descriptor.resolver, inputValue).catch(() => {})
          }
        }
      }
    }

    if (node.children.length > 0) {
      prefetchExternalData(node.children, registry, cachedResolve)
    }
  }
}

type CachedResolve = (
  resolverName: string,
  input: Record<string, unknown>,
) => Promise<unknown>

function createCachedResolve(resolve: ResolveAction): CachedResolve {
  const cachedCall = cache(async (resolverName: string, inputJson: string) => {
    const input = JSON.parse(inputJson) as Record<string, unknown>
    const responses = await resolve([
      { resolver: resolverName, inputs: [input] },
    ])
    const response = responses[0]
    if (response.error !== undefined) throw new Error(response.error)
    return response.data?.[0]
  })

  return (resolverName, input) =>
    cachedCall(resolverName, JSON.stringify(input))
}

async function resolveExternalFields(
  props: Record<string, unknown>,
  externalFields: ExternalFieldDescriptor[],
  cachedResolve: CachedResolve,
): Promise<Record<string, unknown>> {
  const result = structuredClone(props)

  await Promise.all(
    externalFields.flatMap((descriptor) => {
      if (!isDescriptorInScope(result, descriptor)) return []
      const concretePaths = expandWildcardPaths(result, descriptor.path)
      return concretePaths.map(async (path) => {
        const input = get(result, path) as Record<string, unknown> | undefined
        if (!input) return

        try {
          const data = await cachedResolve(descriptor.resolver, input)
          set(result, path, {
            input,
            status: 'resolved',
            data,
            error: undefined,
          } satisfies ExternalField)
        } catch (error) {
          set(result, path, {
            input,
            status: 'error',
            data: undefined,
            error,
          } satisfies ExternalField)
        }
      })
    }),
  )

  return result
}
