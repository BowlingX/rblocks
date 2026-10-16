'use client'

import {
  memo,
  useCallback,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import { FormattedMessage } from 'react-intl'

import type {
  ComponentSchemaInput,
  EditorApiMethods,
  ExternalFieldDescriptor,
  PropsOf,
} from '#schema'

import { useReferencesReady } from '#cms/assets/use-references-ready.js'
import { Alert } from '#ui/alert'
import { ThemeProvider } from '#ui/theme'
import { ownValue } from '#utils/own-value.js'
import { getYTarget } from '#yjs'

import type { ComponentRegistryEntry } from './types.js'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type PageDocument,
  type SchemaRegistry,
} from '../document.js'
import styles from '../renderer.module.css'
import { symbolCycleExceeded } from '../symbol-cycle.js'
import { useIsTrashedSymbolRef } from '../symbol-tree/symbol-trash-context.js'
import {
  EMPTY_SYMBOL_PATH,
  isInsideSymbol,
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
import { useOversizedSymbol } from './symbol-expansion.js'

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

function useStructuredProps(
  nodeId: string,
  node: NodeData,
  entry: ComponentRegistryEntry,
) {
  const renderRichText = useCallback(
    (
      value: unknown,
      fieldPath: string,
      fieldSchema: Parameters<typeof renderYjsRichText>[2],
    ) => renderYjsRichText(value, fieldPath, fieldSchema, nodeId),
    [nodeId],
  )
  return useMemo(() => {
    if (!node.props) return null
    const rootTarget = getYTarget(node.props)
    if (!rootTarget) return null
    ensureRootObserved(rootTarget)
    return getStructured(
      node.props,
      entry.schema.props,
      '',
      renderRichText,
      rendererCache,
    ) as Record<string, unknown>
  }, [node, entry, renderRichText])
}

function useProcessedProps(
  nodeId: string,
  node: NodeData,
  entry: ComponentRegistryEntry,
) {
  const { externalDataStore, editorMode } = useRendererContext()
  const externalData = useNodeExternalData(nodeId)
  const structured = useStructuredProps(nodeId, node, entry)
  const schema = entry.schema as SchemaWithExternal
  const previews = externalDataStore?.previews
  const overrides = editorMode ? schema.editor?.overrideProps : undefined
  return useMemo(() => {
    if (!structured) return null
    const merged = mergeExternalData(
      structured,
      externalData,
      schema.externalFields,
      previews,
    )
    return applyEditorOverrides(merged, overrides)
  }, [structured, externalData, schema, previews, overrides])
}

function useRefetchProp(nodeId: string, schema: SchemaWithExternal) {
  const { externalDataStore } = useRendererContext()
  const refetch = useCallback(
    (fieldPath: string, input: Record<string, unknown>) =>
      externalDataStore
        ? externalDataStore.resolveField(nodeId, fieldPath, input)
        : Promise.reject(new Error('No external data in this view')),
    [externalDataStore, nodeId],
  )
  return schema.externalFields?.length ? { refetch } : null
}

function useEditorApiRefProp(nodeId: string, schema: SchemaWithExternal) {
  const { registerEditorApi } = useRendererContext()
  const editorApiRef = useCallback(
    (handle: EditorApiMethods | null) => {
      if (!handle || !registerEditorApi) return
      return registerEditorApi(nodeId, handle)
    },
    [nodeId, registerEditorApi],
  )
  return registerEditorApi && schema.editor?.api ? { editorApiRef } : null
}

function ComponentNodeRenderer({
  nodeId,
  node,
  entry,
}: {
  nodeId: string
  node: NodeData
  entry: ComponentRegistryEntry
}) {
  const { editorMode, registerRenderError } = useRendererContext()
  const processedProps = useProcessedProps(nodeId, node, entry)
  const { component: Component, schema } = entry
  const editorApiRefProp = useEditorApiRefProp(nodeId, schema)
  const refetchProp = useRefetchProp(nodeId, schema)
  const slots = buildSlots(nodeId, schema.slots)
  const props = {
    ...processedProps,
    ...editorApiRefProp,
    ...refetchProp,
    ...(slots && { slots }),
  }
  const rendered = <Component {...(props as PropsOf<typeof schema>)} />

  return (
    <div className={`node ${styles['node']}`} data-node-id={nodeId}>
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
}

export const NodeRenderer = memo(function NodeRenderer({
  nodeId,
}: {
  nodeId: string
}) {
  const { doc, registry } = useRendererContext()
  const node = useNode(doc, nodeId)
  if (!node || node.type === NODE_TYPE_SLOT) return null
  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return <SymbolRefRenderer nodeId={nodeId} />
  }
  const entry = ownValue(registry, node.type)
  return entry ? (
    <ComponentNodeRenderer nodeId={nodeId} node={node} entry={entry} />
  ) : null
})

const symbolRefStyle = { display: 'contents' } as const
const SYMBOL_READY_TIMEOUT_MS = 2000
const noSymbolDoc = () => null

function useSymbolPageDoc(
  doc: PageDocument<SchemaRegistry>,
  symbolId: string | null,
) {
  const subscribe = useCallback(
    (callback: () => void) => {
      if (!symbolId) return () => {}
      doc.onSymbolDocReady(callback)
      return () => doc.offSymbolDocReady(callback)
    },
    [symbolId, doc],
  )
  const getSnapshot = useCallback(
    () => (symbolId ? doc.getSymbolPageDoc(symbolId) : null),
    [symbolId, doc],
  )
  return useSyncExternalStore(subscribe, getSnapshot, noSymbolDoc)
}

function useSymbolContext(
  parentContext: RendererContextValue<SchemaRegistry>,
  symbolId: string | null,
  symbolPageDoc: PageDocument<SchemaRegistry> | null,
) {
  const ancestors = parentContext.symbolPath ?? EMPTY_SYMBOL_PATH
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
  const cyclic = !!symbolId && symbolCycleExceeded(ancestors, symbolId)
  return cyclic ? null : contextValue
}

function SymbolRefNotice({
  nodeId,
  children,
}: {
  nodeId: string
  children: ReactNode
}) {
  return (
    <div data-node-id={nodeId}>
      <ThemeProvider>
        <Alert live={false}>{children}</Alert>
      </ThemeProvider>
    </div>
  )
}

const SymbolRefRenderer = memo(function SymbolRefRenderer({
  nodeId,
}: {
  nodeId: string
}) {
  const { doc, symbolPath } = useRendererContext()
  const isTrashedSymbolRef = useIsTrashedSymbolRef()
  const oversized = useOversizedSymbol(
    isInsideSymbol(symbolPath) ? null : doc,
    doc.getSymbolRefId(nodeId),
  )
  if (isTrashedSymbolRef(doc, nodeId)) {
    return (
      <SymbolRefNotice nodeId={nodeId}>
        <FormattedMessage defaultMessage="Symbol in Trash" />
      </SymbolRefNotice>
    )
  }
  if (oversized) {
    return (
      <SymbolRefNotice nodeId={nodeId}>
        <FormattedMessage defaultMessage="Symbol too large to show" />
      </SymbolRefNotice>
    )
  }
  return <LinkedSymbolRenderer nodeId={nodeId} />
})

function LinkedSymbolRenderer({ nodeId }: { nodeId: string }) {
  const parentContext = useRendererContext()
  const { doc } = parentContext
  const symbolId = doc.getSymbolRefId(nodeId)
  const symbolPageDoc = useSymbolPageDoc(doc, symbolId)
  const ready = useReferencesReady(symbolPageDoc, SYMBOL_READY_TIMEOUT_MS)
  const contextValue = useSymbolContext(parentContext, symbolId, symbolPageDoc)

  if (!contextValue || !ready) return null

  return (
    <div
      data-node-id={nodeId}
      data-doc-id={doc.ydoc.guid}
      data-symbol-ref={symbolId}
      style={symbolRefStyle}
    >
      <RendererContext value={contextValue}>
        <SymbolContentRenderer />
      </RendererContext>
    </div>
  )
}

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
