import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'

import {
  type ComponentRegistry,
  type ExternalDataStore,
  type NodeData,
  type NodeExternalData,
  type PageDocument,
  type PageRendererProps,
  type SchemaRegistry,
  getFormSnapshot,
  isDescriptorInScope,
  NODE_TYPE_SYMBOL_REF,
  useNode,
} from '#cms'
import { useEditorStore } from '#editor/editor-store-context.jsx'
import {
  ExternalDataProvider,
  JsonForm,
  YjsFormProvider,
} from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { ownValue } from '#utils/own-value.js'

import { FormCustomControls } from '../form-custom-controls.js'
import { useYjsFormBinding } from '../yjs-form-binding.js'
import { NothingSelected } from './nothing-selected.js'
import { SymbolRefPanel } from './symbol-ref-panel.js'

export function useStoreExternalData<TRegistry extends SchemaRegistry>(
  store: ExternalDataStore<TRegistry> | undefined,
  nodeId: string | null,
) {
  const cacheRef = useRef<{
    data: NodeExternalData | undefined
    version: number
    nodeId: string | null
    store: ExternalDataStore<TRegistry> | undefined
  }>({ data: undefined, version: -1, nodeId: null, store: undefined })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!store || !nodeId) return () => {}
      const unsubscribe = store.subscribe(nodeId, () => {
        versionRef.current++
        callback()
      })
      versionRef.current++
      return unsubscribe
    },
    [store, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (
      cacheRef.current.nodeId !== nodeId ||
      cacheRef.current.store !== store
    ) {
      cacheRef.current = { data: undefined, version: -1, nodeId, store }
      versionRef.current = 0
    }

    if (!store || !nodeId) return

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.data
    }
    const data = store.getNodeExternalData(nodeId)
    cacheRef.current = { data, version: versionRef.current, nodeId, store }
    return data
  }, [store, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

const emptyStaleFields: string[] = []

function useStaleFields<TRegistry extends SchemaRegistry>(
  store: ExternalDataStore<TRegistry> | undefined,
  nodeId: string | null,
) {
  const subscribe = useCallback(
    (cb: () => void) => {
      if (!store || !nodeId) return () => {}
      return store.subscribe(nodeId, cb)
    },
    [store, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (!store || !nodeId) return emptyStaleFields
    return store.getStaleFields(nodeId)
  }, [store, nodeId])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

function useExternalDataBinding<TRegistry extends SchemaRegistry>(
  store: ExternalDataStore<TRegistry> | undefined,
  nodeId: string | null,
) {
  const externalData = useStoreExternalData(store, nodeId)
  const staleFields = useStaleFields(store, nodeId)

  const onRefreshNode = useCallback(() => {
    if (!store || !nodeId) return
    store.refreshNode(nodeId)
  }, [store, nodeId])

  const onRefreshField = useCallback(
    (fieldPath: string) => {
      if (!store || !nodeId) return
      store.refreshField(nodeId, fieldPath)
    },
    [store, nodeId],
  )

  return { externalData, staleFields, onRefreshNode, onRefreshField }
}

function useNodeFormData(node: NodeData | null, nodeId: string | null) {
  const getProxy = useCallback(
    () => (node?.props as Record<string, unknown> | undefined) ?? null,
    [node?.props],
  )
  const { pendingFormData, clearPending, registerFieldPath, handleChange } =
    useYjsFormBinding(getProxy)

  useEffect(() => {
    clearPending()
  }, [nodeId, clearPending])

  const currentPropsJson = useMemo(
    () => (node?.props ? getFormSnapshot(node.props) : undefined),
    [node],
  )

  return {
    currentPropsJson,
    formData: pendingFormData ?? currentPropsJson,
    deferStructural: pendingFormData !== null,
    registerFieldPath,
    handleChange,
  }
}

function useFormSchema<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  type: string | undefined,
) {
  return useMemo(() => {
    const entry = ownValue(registry, type)
    return entry ? componentSchemaToFormSchemaProps(entry.schema) : null
  }, [registry, type])
}

function hasExternalFieldsInScope<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  type: string | undefined,
  propsJson: Record<string, unknown> | undefined,
) {
  const schema = ownValue(registry, type)?.schema
  if (!schema || !propsJson) return false
  return schema.externalFields.some((descriptor) =>
    isDescriptorInScope(propsJson, descriptor),
  )
}

function symbolRefOf<TRegistry extends SchemaRegistry>(
  doc: PageDocument<TRegistry>,
  nodeId: string,
) {
  const symbolId = doc.getSymbolRefId(nodeId) ?? null
  const symbolName = symbolId ? doc.getSymbolName(symbolId) : null
  return { symbolId, name: symbolName ?? doc.getNodeName(nodeId) ?? null }
}

interface NodePropsFormProps<TRegistry extends SchemaRegistry> extends Pick<
  PageRendererProps<TRegistry>,
  'registry' | 'externalDataStore'
> {
  node: NodeData
  nodeId: string
}

function NodePropsForm<TRegistry extends SchemaRegistry>({
  registry,
  externalDataStore,
  node,
  nodeId,
}: NodePropsFormProps<TRegistry>) {
  const formSchema = useFormSchema(registry, node.type)
  const externalDataBinding = useExternalDataBinding(externalDataStore, nodeId)
  const {
    currentPropsJson,
    formData,
    deferStructural,
    registerFieldPath,
    handleChange,
  } = useNodeFormData(node, nodeId)

  const hasExternalFields = useMemo(
    () => hasExternalFieldsInScope(registry, node.type, currentPropsJson),
    [registry, node.type, currentPropsJson],
  )

  if (!formSchema) return null

  return (
    <FormCustomControls>
      <ExternalDataProvider
        {...externalDataBinding}
        hasExternalFields={hasExternalFields}
      >
        <YjsFormProvider
          proxy={node.props ?? null}
          deferStructural={deferStructural}
          registerFieldPath={registerFieldPath}
        >
          <JsonForm
            idPrefix="root"
            formData={formData}
            schema={formSchema.jsonSchema}
            uiSchema={formSchema.uiSchema}
            validator={formSchema.validator}
            onChange={handleChange}
          />
        </YjsFormProvider>
      </ExternalDataProvider>
    </FormCustomControls>
  )
}

function ComponentPropsFormInner<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
}: PageRendererProps<TRegistry>) {
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const node = useNode(doc, selectedNodeId)
  if (!node || !selectedNodeId) return <NothingSelected />
  if (node.type === NODE_TYPE_SYMBOL_REF) {
    return <SymbolRefPanel {...symbolRefOf(doc, selectedNodeId)} />
  }
  return (
    <NodePropsForm
      registry={registry}
      externalDataStore={externalDataStore}
      node={node}
      nodeId={selectedNodeId}
    />
  )
}

export const ComponentPropsForm = memo(
  ComponentPropsFormInner,
) as typeof ComponentPropsFormInner
