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
  type PageRendererProps,
  type SchemaRegistry,
  getFormSnapshot,
  isDescriptorInScope,
  useNode,
} from '#cms'
import { useEditorStore } from '#editor/editor-store-context.jsx'
import {
  ExternalDataProvider,
  JsonForm,
  YjsFormProvider,
} from '#ui/form/json-form'
import {
  type ConvertedSchema,
  componentSchemaToFormSchemaProps,
} from '#ui/form/json-form/json-schema'

import { FormCustomControls } from '../form-custom-controls.js'
import { useYjsFormBinding } from '../yjs-form-binding.js'

export function useStoreExternalData<TRegistry extends SchemaRegistry>(
  store: ExternalDataStore<TRegistry> | undefined,
  nodeId: string | null,
) {
  const cacheRef = useRef<{
    data: NodeExternalData | undefined
    version: number
    nodeId: string | null
  }>({ data: undefined, version: -1, nodeId: null })
  const versionRef = useRef(0)

  const subscribe = useCallback(
    (callback: () => void) => {
      if (!store || !nodeId) return () => {}
      return store.subscribe(nodeId, () => {
        versionRef.current++
        callback()
      })
    },
    [store, nodeId],
  )

  const getSnapshot = useCallback(() => {
    if (cacheRef.current.nodeId !== nodeId) {
      cacheRef.current = { data: undefined, version: -1, nodeId }
      versionRef.current = 0
    }

    if (!store || !nodeId) return

    if (cacheRef.current.version === versionRef.current) {
      return cacheRef.current.data
    }
    const data = store.getNodeExternalData(nodeId)
    cacheRef.current = { data, version: versionRef.current, nodeId }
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
  const { pendingFormData, setPendingFormData, handleChange } =
    useYjsFormBinding(getProxy)

  useEffect(() => {
    setPendingFormData(null)
  }, [nodeId, setPendingFormData])

  const currentPropsJson = useMemo(
    () => (node?.props ? getFormSnapshot(node.props) : undefined),
    [node],
  )

  return {
    currentPropsJson,
    formData: pendingFormData ?? currentPropsJson,
    deferStructural: pendingFormData !== null,
    handleChange,
  }
}

function useFormSchema<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  type: string | undefined,
) {
  const allSchemas = useMemo(() => {
    const schemasByType = new Map<string, ConvertedSchema>()
    for (const [key, value] of Object.entries(registry)) {
      schemasByType.set(key, componentSchemaToFormSchemaProps(value.schema))
    }
    return schemasByType
  }, [registry])

  return useMemo(() => (type ? allSchemas.get(type) : null), [allSchemas, type])
}

function hasExternalFieldsInScope<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  type: string | undefined,
  propsJson: Record<string, unknown> | undefined,
) {
  const schema = type ? registry[type]?.schema : undefined
  if (!schema || !propsJson) return false
  return schema.externalFields.some((descriptor) =>
    isDescriptorInScope(propsJson, descriptor),
  )
}

function ComponentPropsFormInner<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
}: PageRendererProps<TRegistry>) {
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const node = useNode(doc, selectedNodeId)
  const formSchema = useFormSchema(registry, node?.type)
  const externalDataBinding = useExternalDataBinding(
    externalDataStore,
    selectedNodeId,
  )
  const { currentPropsJson, formData, deferStructural, handleChange } =
    useNodeFormData(node, selectedNodeId)

  const hasExternalFields = useMemo(
    () => hasExternalFieldsInScope(registry, node?.type, currentPropsJson),
    [registry, node?.type, currentPropsJson],
  )

  if (!formSchema) return null

  return (
    <FormCustomControls>
      <ExternalDataProvider
        {...externalDataBinding}
        hasExternalFields={hasExternalFields}
      >
        <YjsFormProvider
          proxy={node?.props ?? null}
          deferStructural={deferStructural}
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

export const ComponentPropsForm = memo(
  ComponentPropsFormInner,
) as typeof ComponentPropsFormInner
