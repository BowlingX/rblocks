'use client'

import {
  memo,
  useCallback,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import type {
  ComponentSchemaInput,
  EditorApiMethods,
  ExternalFieldDescriptor,
  PropsOf,
} from '#schema'

import { useReferencesReady } from '#cms/assets/use-references-ready.js'
import { getYTarget } from '#yjs'

import type {
  ExternalPreview,
  NodeExternalData,
} from '../external-data/index.js'
import type { ComponentRegistryEntry } from './types.js'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type SchemaRegistry,
} from '../document.js'
import styles from '../renderer.module.css'
import { symbolCycleExceeded } from '../symbol-cycle.js'
import {
  EMPTY_SYMBOL_PATH,
  RendererContext,
  type RendererContextValue,
  useRendererContext,
} from './context.js'
import { applyEditorOverrides } from './editor-overrides.js'
import { mergeExternalData } from './external-data.js'
import { useChildren, useNode, useNodeExternalData } from './hooks.js'
import { NodeErrorBoundary } from './node-error-boundary.js'
import {
  createStructuredCache,
  ensureRootObserved,
  getStructured,
} from './props-cache.js'
import { renderYjsRichText } from './richtext-render.js'

type SchemaWithExternal = ComponentSchemaInput & {
  externalFields?: ExternalFieldDescriptor[]
}

function buildSlots(
  nodeId: string,
  slotsSchema: ComponentSchemaInput['slots'],
): Record<string, ReactNode> | undefined {
  if (!slotsSchema) return undefined
  const slots: Record<string, ReactNode> = {}
  for (const slotName of Object.keys(slotsSchema)) {
    const slotId = `${nodeId}:${slotName}`
    slots[slotName] = (
      <SlotRenderer slotName={slotName} key={slotId} slotId={slotId} />
    )
  }
  return slots
}

const rendererCache = createStructuredCache()

function useProcessedProps(
  nodeId: string,
  node: NodeData | null,
  entry: ComponentRegistryEntry | null | undefined,
  externalData: NodeExternalData | undefined,
  schemaWithExternal: SchemaWithExternal | undefined,
  previews: Record<string, ExternalPreview> | undefined,
  overrides: Record<string, unknown> | undefined,
) {
  const renderRichText = useCallback(
    (
      value: unknown,
      fieldPath: string,
      fieldSchema: Parameters<typeof renderYjsRichText>[2],
    ) => renderYjsRichText(value, fieldPath, fieldSchema, nodeId),
    [nodeId],
  )
  const structured = useMemo(() => {
    if (!node?.props) return null
    const rootTarget = getYTarget(node.props)
    if (!rootTarget) return null
    ensureRootObserved(rootTarget)
    return getStructured(
      node.props,
      entry?.schema.props,
      '',
      renderRichText,
      rendererCache,
    ) as Record<string, unknown>
  }, [node, entry, renderRichText])
  const props = useMemo(() => {
    if (!structured) return null
    const merged = mergeExternalData(
      structured,
      externalData,
      schemaWithExternal?.externalFields,
      previews,
    )
    return applyEditorOverrides(merged, overrides)
  }, [structured, externalData, schemaWithExternal, previews, overrides])
  return props
}

// TODO: Think about this again in the future if we want to allow refetching from within components in editor mode
// It should be no problem technically, but it should not be called within effect, as this might cause unnecessary fetches
// Should be made clear in the documentation
function useRefetchField(
  externalDataStore: RendererContextValue<SchemaRegistry>['externalDataStore'],
  nodeId: string,
) {
  return useCallback(
    (fieldPath: string, input: Record<string, unknown>) => {
      if (!externalDataStore) return Promise.resolve()
      return externalDataStore.refreshField(nodeId, fieldPath, input)
    },
    [externalDataStore, nodeId],
  )
}

export const NodeRenderer = memo(function NodeRenderer({
  nodeId,
}: {
  nodeId: string
}) {
  const {
    doc,
    registry,
    externalDataStore,
    editorMode,
    registerEditorApi,
    registerRenderError,
  } = useRendererContext()
  const node = useNode(doc, nodeId)
  const externalData = useNodeExternalData(nodeId)
  const entry =
    node?.type && node.type !== NODE_TYPE_SLOT ? registry[node.type] : null
  const schemaWithExternal = entry?.schema as SchemaWithExternal | undefined
  const refetch = useRefetchField(externalDataStore, nodeId)
  const processedProps = useProcessedProps(
    nodeId,
    node,
    entry,
    externalData,
    schemaWithExternal,
    externalDataStore?.previews,
    editorMode ? schemaWithExternal?.editor?.overrideProps : undefined,
  )
  const editorApiRef = useCallback(
    (handle: EditorApiMethods | null) => {
      if (!handle || !registerEditorApi) return
      return registerEditorApi(nodeId, handle)
    },
    [nodeId, registerEditorApi],
  )

  if (!node) return null
  if (node.type === NODE_TYPE_SLOT) return null
  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return <SymbolRefRenderer nodeId={nodeId} />
  }
  if (!entry) return null

  const { component: Component, schema } = entry
  const slots = buildSlots(nodeId, schema.slots)
  const hasExternalFields = !!schemaWithExternal?.externalFields?.length
  const hasEditorApi = Boolean(
    registerEditorApi && schemaWithExternal?.editor?.api,
  )
  const props = {
    ...processedProps,
    ...(hasEditorApi && { editorApiRef }),
    ...(hasExternalFields && { refetch }),
    ...(slots && { slots }),
  }
  const rendered = <Component {...(props as PropsOf<typeof schema>)} />

  return (
    <div
      data-accepts-children={slots ? 'true' : 'false'}
      data-type={node.type}
      className={`node ${styles['node']}`}
      data-node-id={nodeId}
    >
      {editorMode ? (
        <NodeErrorBoundary
          nodeId={nodeId}
          label={schema.displayLabel ?? node.type}
          resetKey={processedProps}
          registerRenderError={registerRenderError}
        >
          {rendered}
        </NodeErrorBoundary>
      ) : (
        rendered
      )}
    </div>
  )
})

const symbolRefStyle = { display: 'contents' } as const
const SYMBOL_READY_TIMEOUT_MS = 2000

const SymbolRefRenderer = memo(function SymbolRefRenderer({
  nodeId,
}: {
  nodeId: string
}) {
  const parentContext = useRendererContext()
  const { doc } = parentContext
  const ancestors = parentContext.symbolPath ?? EMPTY_SYMBOL_PATH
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

  const ready = useReferencesReady(symbolPageDoc, SYMBOL_READY_TIMEOUT_MS)

  const nextPath = useMemo(
    () => (symbolId ? [...ancestors, symbolId] : ancestors),
    [ancestors, symbolId],
  )

  const contextValue = useMemo(
    () =>
      symbolPageDoc
        ? ({
            ...parentContext,
            doc: symbolPageDoc,
            symbolPath: nextPath,
          } as RendererContextValue<SchemaRegistry>)
        : null,
    [parentContext, symbolPageDoc, nextPath],
  )

  if (
    !contextValue ||
    !ready ||
    (symbolId && symbolCycleExceeded(ancestors, symbolId))
  )
    return null

  return (
    <div
      data-node-id={nodeId}
      data-doc-id={doc.ydoc.guid}
      data-symbol-ref={symbolId}
      data-type={NODE_TYPE_SYMBOL_REF}
      style={symbolRefStyle}
    >
      <RendererContext value={contextValue}>
        <SymbolContentRenderer />
      </RendererContext>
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
