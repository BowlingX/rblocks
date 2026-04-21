'use client'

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

import type {
  ComponentSchemaInput,
  ExternalFieldDescriptor,
  PropsOf,
} from '#schema'

import { isRichText } from '#yjs'

import type { ExternalDataStore, NodeExternalData } from './external-data.js'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type PageDocument,
  type SchemaRegistry,
} from './document.js'
import styles from './renderer.module.css'
import {
  type RichTextRenderFn,
  getRichTextMetaFromSchema,
  pmSchema,
  processPropsForRender,
  renderRichTextJsonToReact,
} from './richtext.js'
import { expandWildcardPaths, pathKey } from './wildcard-paths.js'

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

const emptyRichTextStyle = {
  display: 'inline-block',
  minWidth: 1,
  minHeight: '1em',
} as const

const renderYjsRichText: RichTextRenderFn = (value, fieldPath, fieldSchema) => {
  if (!isRichText(value)) return

  if (value.fragment.length === 0) {
    return (
      <span
        data-richtext-field={fieldPath}
        data-richtext-empty="true"
        style={emptyRichTextStyle}
      />
    )
  }

  const prosemirrorNode = yXmlFragmentToProseMirrorRootNode(
    value.fragment,
    pmSchema,
  )
  const json = prosemirrorNode.toJSON()
  const { nodeClasses, singleBlock } = getRichTextMetaFromSchema(fieldSchema)
  return renderRichTextJsonToReact(json, fieldPath, nodeClasses, singleBlock)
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
    doc: PageDocument<T> | null
  }>({
    node: null,
    version: -1,
    nodeId: undefined,
    doc: null,
  })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!nodeId) {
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
    if (cacheRef.current.nodeId !== nodeId || cacheRef.current.doc !== doc) {
      cacheRef.current = { node: null, version: -1, nodeId, doc }
      versionRef.current = 0
    }

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.node
    }

    const node = nodeId ? doc.getNode(nodeId) : null

    cacheRef.current = { node, version: versionRef.current, nodeId, doc }
    return node
  }, [doc, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function useChildren<T extends SchemaRegistry>(
  doc: PageDocument<T>,
  nodeId: string,
) {
  const cacheRef = useRef<{
    children: string[]
    version: number
    doc: PageDocument<T> | null
    nodeId: string | null
  }>({
    children: [],
    version: -1,
    doc: null,
    nodeId: null,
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
    if (cacheRef.current.doc !== doc || cacheRef.current.nodeId !== nodeId) {
      cacheRef.current = { children: [], version: -1, doc, nodeId }
      versionRef.current = 0
    }

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.children
    }

    const children = doc.getChildren(nodeId)
    cacheRef.current = { children, version: versionRef.current, doc, nodeId }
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
    if (!externalDataStore) return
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

  const result = structuredClone(props)

  for (const descriptor of externalFields) {
    const concretePaths = expandWildcardPaths(result, descriptor.path)

    for (const path of concretePaths) {
      const key = pathKey(path)
      const entry = externalData?.[key]

      let current: Record<string, unknown> = result
      for (let i = 0; i < path.length - 1; i++) {
        const segment = path[i]
        if (segment == null) continue
        if (current[segment] && typeof current[segment] === 'object') {
          current = current[segment] as Record<string, unknown>
        } else {
          current = result
          break
        }
      }

      const lastSegment = path.at(-1)
      if (lastSegment == null) continue
      if (!entry && current[lastSegment] == null) continue
      current[lastSegment] = {
        input: entry?.input ?? current[lastSegment] ?? {},
        status: entry?.status ?? 'loading',
        data: entry?.data,
        error: entry?.error,
      }
    }
  }

  return result
}

const NodeRenderer = memo(function NodeRenderer({
  nodeId,
}: {
  nodeId: string
}) {
  const { doc, registry, externalDataStore } = useRendererContext()
  const node = useNode(doc, nodeId)
  const externalData = useNodeExternalData(nodeId)

  const entry =
    node?.type && node.type !== NODE_TYPE_SLOT ? registry[node.type] : null

  const schemaWithExternal = entry?.schema as
    | (ComponentSchemaInput & { externalFields?: ExternalFieldDescriptor[] })
    | undefined

  // TODO: Think about this again in the future if we want to allow refetching from within components in editor mode
  // It should be no problem technically, but it should not be called within effect, as this might cause unecessary fetches
  // Should be made clear in the documentation
  const refetch = useCallback(
    (fieldPath: string, input: Record<string, unknown>) => {
      if (!externalDataStore) return Promise.resolve()
      return externalDataStore.refreshField(nodeId, fieldPath, input)
    },
    [externalDataStore, nodeId],
  )

  const processedProps = useMemo(() => {
    if (!node?.props) return null
    const rendered = processPropsForRender(
      node.props,
      entry?.schema.props,
      '',
      renderYjsRichText,
    )
    return mergeExternalData(
      rendered,
      externalData,
      schemaWithExternal?.externalFields,
    )
  }, [node, entry, externalData, schemaWithExternal])

  if (!node) return null
  if (node.type === NODE_TYPE_SLOT) return null
  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return <SymbolRefRenderer nodeId={nodeId} />
  }
  if (!entry) return null

  const { component: Component, schema } = entry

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

  const hasExternalFields = !!schemaWithExternal?.externalFields?.length
  const props = {
    ...processedProps,
    ...(hasExternalFields && { refetch }),
    ...(slots && { slots }),
  }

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

const symbolRefStyle = { display: 'contents' } as const

const SymbolRefRenderer = memo(function SymbolRefRenderer({
  nodeId,
}: {
  nodeId: string
}) {
  const { doc, registry, externalDataStore } = useRendererContext()

  const symbolId = doc.getSymbolRefId(nodeId)

  const symbolPageDoc = useSyncExternalStore(
    useCallback(
      (callback: () => void) => {
        if (!symbolId) return () => {}
        doc.onSymbolDocReady(callback)
        return () => doc.offSymbolDocReady(callback)
      },
      [symbolId, doc],
    ),
    useCallback(
      () => (symbolId ? doc.getSymbolPageDoc(symbolId) : null),
      [symbolId, doc],
    ),
    useCallback(() => null, []),
  )

  const contextValue = useMemo(
    () =>
      symbolPageDoc
        ? ({
            doc: symbolPageDoc,
            registry,
            externalDataStore,
          } as RendererContextValue<SchemaRegistry>)
        : null,
    [symbolPageDoc, registry, externalDataStore],
  )

  if (!contextValue) return null

  return (
    <div
      data-node-id={nodeId}
      data-doc-id={doc.ydoc.guid}
      data-symbol-ref={symbolId}
      data-type={NODE_TYPE_SYMBOL_REF}
      style={symbolRefStyle}
    >
      <RendererContext.Provider value={contextValue}>
        <SymbolContentRenderer />
      </RendererContext.Provider>
    </div>
  )
})

const SymbolContentRenderer = memo(function SymbolContentRenderer() {
  const { doc } = useRendererContext()
  const rootChildren = useChildren(doc, 'root')

  return rootChildren.map((childId) => (
    <NodeRenderer key={childId} nodeId={childId} />
  ))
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
    <div data-slot={slotName} className={styles['slot']}>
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
    externalDataStore.fetchAll()
    return externalDataStore.observe()
  }, [externalDataStore])

  const rootChildren = useChildren(doc, 'root')

  return (
    <RendererContext.Provider value={contextValue}>
      {rootChildren.map((nodeId) => (
        <NodeRenderer key={nodeId} nodeId={nodeId} />
      ))}
    </RendererContext.Provider>
  )
}
