'use client'

import { getSchema } from '@tiptap/core'
import { renderToReactElement } from '@tiptap/static-renderer/pm/react'
import type { ComponentType as ReactComponentType, ReactNode } from 'react'
import {
  createContext,
  memo,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'
import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror'
import type * as Y from 'yjs'
import type { z } from 'zod'
import { createHeadingRenderer } from '@/lib/components/editor/tiptap/components/HeadingRenderer'
import { createInlineSpanRenderer } from '@/lib/components/editor/tiptap/components/InlineSpanRenderer'
import { createParagraphRenderer } from '@/lib/components/editor/tiptap/components/ParagraphRenderer'
import { buildExtensions } from '@/lib/components/editor/tiptap/extensions'
import {
  type ComponentSchemaInput,
  type ExternalFieldDescriptor,
  getFieldMeta,
  type PropsOf,
  type RichTextNodeClasses,
  type SingleBlockConfig,
} from '@/lib/schema/cms'
import { isRichText } from '@/lib/yjs/proxy'
import type { NodeData, PageDocument, SchemaRegistry } from './document'
import type { ExternalDataStore, NodeExternalData } from './external-data'
import styles from './renderer.module.css'

/** Entry in a component registry - schema + React component */
export interface ComponentRegistryEntry<
  TSchema extends ComponentSchemaInput = ComponentSchemaInput,
> {
  schema: TSchema
  component: ReactComponentType<PropsOf<TSchema>>
}

/** Full component registry mapping type names to entries */
export type ComponentRegistry<
  TSchemaRegistry extends SchemaRegistry = SchemaRegistry,
> = {
  [K in keyof TSchemaRegistry]: ComponentRegistryEntry<TSchemaRegistry[K]>
}

// Base extensions include all node types (paragraph, heading, inlineSpan, etc.)
const baseExtensions = buildExtensions()
const pmSchema = getSchema(baseExtensions)

function renderRichTextToReact(
  fragment: Y.XmlFragment,
  fieldPath?: string,
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
): ReactNode {
  // For empty fragments, render a placeholder span that can still be targeted
  if (fragment.length === 0) {
    return fieldPath ? (
      <span
        data-richtext-field={fieldPath}
        data-richtext-empty="true"
        style={{ display: 'inline-block', minWidth: 1, minHeight: '1em' }}
      />
    ) : null
  }

  const prosemirrorNode = yXmlFragmentToProseMirrorRootNode(fragment, pmSchema)
  const json = prosemirrorNode.toJSON()

  // Build extensions with nodeClasses and singleBlock for rendering
  const extensions = buildExtensions({ nodeClasses, singleBlock })

  // Create renderers with nodeClasses if provided
  const paragraphRenderer = createParagraphRenderer(nodeClasses?.paragraph)
  const headingRenderer = createHeadingRenderer(nodeClasses?.heading)
  const inlineSpanRenderer = createInlineSpanRenderer(nodeClasses?.inlineSpan)

  const content = renderToReactElement({
    content: json,
    extensions,
    options: {
      nodeMapping: {
        paragraph: paragraphRenderer,
        heading: headingRenderer,
        inlineSpan: inlineSpanRenderer,
      },
    },
  })

  // Wrap with marker if fieldPath provided
  // Note: We use display:contents so the wrapper doesn't affect layout,
  // which is important for static rendering. The editor calculates the
  // bounding rect from children to handle this.
  if (fieldPath) {
    return (
      <span data-richtext-field={fieldPath} style={{ display: 'contents' }}>
        {content}
      </span>
    )
  }

  return content
}

/**
 * Gets richtext metadata (nodeClasses, singleBlock) from its schema metadata.
 */
function getRichTextMetaFromSchema(schema: z.ZodTypeAny | undefined): {
  nodeClasses?: RichTextNodeClasses
  singleBlock?: SingleBlockConfig
} {
  if (!schema) return {}
  const meta = getFieldMeta(schema)
  if (meta?.widget === 'richtext') {
    return {
      nodeClasses: meta.nodeClasses,
      singleBlock: meta.singleBlock,
    }
  }
  return {}
}

/**
 * Navigates a Zod schema to find the field schema at a given path.
 */
function getFieldSchemaAtPath(
  schema: z.ZodTypeAny,
  path: string[],
): z.ZodTypeAny | undefined {
  let current = schema

  for (const part of path) {
    if ('shape' in current && current.shape) {
      const shape = current.shape as Record<string, z.ZodTypeAny>
      if (part in shape) {
        current = shape[part]
      } else {
        return undefined
      }
    } else {
      return undefined
    }
  }

  return current
}

/**
 * Unwraps a Zod array schema to get the element schema.
 */
function getArrayElementSchema(
  schema: z.ZodTypeAny | undefined,
): z.ZodTypeAny | undefined {
  if (!schema) return undefined
  // Check if it's a ZodArray - it has an 'element' property
  if ('element' in schema && schema.element) {
    return schema.element as z.ZodTypeAny
  }
  return undefined
}

function processPropsForRender(
  props: Record<string, unknown>,
  propsSchema?: z.ZodTypeAny,
  parentPath = '',
): Record<string, unknown> {
  const processed: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(props)) {
    const fieldPath = parentPath ? `${parentPath}.${key}` : key

    // Get the field schema for this key
    const fieldSchema = propsSchema
      ? getFieldSchemaAtPath(propsSchema, [key])
      : undefined

    if (isRichText(value)) {
      const { nodeClasses, singleBlock } =
        getRichTextMetaFromSchema(fieldSchema)
      processed[key] = renderRichTextToReact(
        value.fragment,
        fieldPath,
        nodeClasses,
        singleBlock,
      )
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      processed[key] = processPropsForRender(
        value as Record<string, unknown>,
        fieldSchema,
        fieldPath,
      )
    } else if (Array.isArray(value)) {
      // For arrays, unwrap to get the element schema
      const elementSchema = getArrayElementSchema(fieldSchema)
      processed[key] = value.map((item, index) =>
        item && typeof item === 'object'
          ? processPropsForRender(
              item as Record<string, unknown>,
              elementSchema,
              `${fieldPath}.${index}`,
            )
          : item,
      )
    } else {
      processed[key] = value
    }
  }

  return processed
}

interface RendererContextValue<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  registry: ComponentRegistry<TRegistry>
  externalDataStore?: ExternalDataStore<TRegistry>
}

// Use unknown registry in context - we validate at render time
const RendererContext =
  createContext<RendererContextValue<SchemaRegistry> | null>(null)

function useRendererContext() {
  const ctx = use(RendererContext)
  if (!ctx) {
    throw new Error('useRendererContext must be used within PageRenderer')
  }
  return ctx
}

export function useNode<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  nodeId?: string | null,
) {
  const cacheRef = useRef<{
    node: NodeData | null
    version: number
    nodeId: string | null | undefined
  }>({
    node: null,
    version: -1,
    nodeId: undefined,
  })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!nodeId) {
        // No subscription when nodeId is null/undefined
        // Return a no-op cleanup
        return () => {}
      }

      const wrappedCallback = () => {
        versionRef.current++
        callback()
      }
      doc.tree.observeNode(nodeId, wrappedCallback)
      return () => {
        doc.tree.unobserveNode(nodeId, wrappedCallback)
      }
    },
    [doc, nodeId],
  )

  const getSnapshot = useCallback(() => {
    // Invalidate cache if nodeId changed
    if (cacheRef.current.nodeId !== nodeId) {
      cacheRef.current = { node: null, version: -1, nodeId }
      versionRef.current = 0
    }

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.node
    }

    const node = nodeId ? doc.getNode(nodeId) : null

    cacheRef.current = { node, version: versionRef.current, nodeId }
    return node
  }, [doc, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
// ... rest stays the same ...

function useChildren<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  nodeId: string,
) {
  const cacheRef = useRef<{ children: string[]; version: number }>({
    children: [],
    version: -1,
  })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      const wrappedCallback = () => {
        versionRef.current++
        callback()
      }
      doc.tree.observeChildren(nodeId, wrappedCallback)
      return () => doc.tree.unobserveChildren(nodeId, wrappedCallback)
    },
    [doc, nodeId],
  )

  const getSnapshot = useCallback(() => {
    // Only refetch if version changed
    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.children
    }

    const children = doc.getChildren(nodeId)
    cacheRef.current = { children, version: versionRef.current }
    return children
  }, [doc, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function useNodeExternalData(nodeId: string) {
  const { externalDataStore } = useRendererContext()
  const cacheRef = useRef<{
    data: NodeExternalData | undefined
    version: number
  }>({ data: undefined, version: -1 })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!externalDataStore) return () => {}
      return externalDataStore.subscribe(nodeId, () => {
        versionRef.current++
        callback()
      })
    },
    [externalDataStore, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (!externalDataStore) return undefined
    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.data
    }
    const data = externalDataStore.getNodeExternalData(nodeId)
    cacheRef.current = { data, version: versionRef.current }
    return data
  }, [externalDataStore, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function mergeExternalData(
  props: Record<string, unknown>,
  externalData: NodeExternalData | undefined,
  externalFields: ExternalFieldDescriptor[] | undefined,
): Record<string, unknown> {
  if (!externalFields?.length) return props

  const result = { ...props }

  for (const descriptor of externalFields) {
    const key = descriptor.path.join('.')
    const entry = externalData?.[key]

    let current: Record<string, unknown> = result
    for (let i = 0; i < descriptor.path.length - 1; i++) {
      const segment = descriptor.path[i]
      if (current[segment] && typeof current[segment] === 'object') {
        current[segment] = { ...(current[segment] as Record<string, unknown>) }
        current = current[segment] as Record<string, unknown>
      } else {
        current = result
        break
      }
    }

    const lastSegment = descriptor.path[descriptor.path.length - 1]
    current[lastSegment] = {
      input: entry?.input ?? current[lastSegment] ?? {},
      status: entry?.status ?? 'loading',
      data: entry?.data,
      error: entry?.error,
    }
  }

  return result
}

const NodeRenderer = memo(function NodeRenderer({
  nodeId,
}: {
  nodeId: string
}) {
  const { doc, registry } = useRendererContext()
  const node = useNode(doc, nodeId)
  const externalData = useNodeExternalData(nodeId)

  const entry = node?.type && node.type !== '$slot' ? registry[node.type] : null

  const schemaWithExternal = entry?.schema as
    | (ComponentSchemaInput & { externalFields?: ExternalFieldDescriptor[] })
    | undefined

  const processedProps = useMemo(() => {
    if (!node?.props) return null
    const rendered = processPropsForRender(node.props, entry?.schema.props)
    return mergeExternalData(
      rendered,
      externalData,
      schemaWithExternal?.externalFields,
    )
  }, [node, entry, externalData, schemaWithExternal])

  if (!node) return null
  if (node.type === '$slot') return null
  if (!entry) return null

  const { component: Component, schema } = entry

  // Build slots
  let slots: Record<string, ReactNode> | undefined
  if (schema.slots) {
    slots = {}
    for (const slotName of Object.keys(schema.slots)) {
      const slotId = `${nodeId}:${slotName}`
      slots[slotName] = (
        <SlotRenderer slotName={slotName} key={slotId} slotId={slotId} />
      )
    }
  }

  const props = { ...processedProps, ...(slots && { slots }) }

  return (
    <div
      data-accepts-children={slots ? 'true' : 'false'}
      data-type={node.type}
      className="node"
      data-node-id={nodeId}
    >
      <Component {...(props as PropsOf<typeof schema>)} />
    </div>
  )
})

const SlotRenderer = memo(function SlotRenderer({
  slotId,
  slotName,
}: {
  slotId: string
  slotName: string
}) {
  const { doc } = useRendererContext()
  const slotChildren = useChildren(doc, slotId)

  return (
    <div data-slot={slotName} className={styles.slot}>
      {slotChildren.map((childId) => (
        <NodeRenderer key={childId} nodeId={childId} />
      ))}
    </div>
  )
})

export interface PageRendererProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
  registry: ComponentRegistry<TRegistry>
  externalDataStore?: ExternalDataStore<TRegistry>
}

export function PageRenderer<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
}: PageRendererProps<TRegistry>) {
  const rootChildren = useChildren(doc, 'root')

  const contextValue = useMemo(
    () =>
      ({
        doc,
        registry,
        externalDataStore,
      }) as unknown as RendererContextValue<SchemaRegistry>,
    [doc, registry, externalDataStore],
  )

  useEffect(() => {
    if (!externalDataStore) return
    externalDataStore.fetchAll(rootChildren)
  }, [externalDataStore, rootChildren])

  return (
    <RendererContext.Provider value={contextValue}>
      {rootChildren.map((nodeId) => (
        <NodeRenderer key={nodeId} nodeId={nodeId} />
      ))}
    </RendererContext.Provider>
  )
}
