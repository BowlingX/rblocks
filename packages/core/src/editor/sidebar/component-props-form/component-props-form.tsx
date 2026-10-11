import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'

import {
  type ExternalDataStore,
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

function ComponentPropsFormInner<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
}: PageRendererProps<TRegistry>) {
  const allSchemas = useMemo(() => {
    const schemasByType = new Map<string, ConvertedSchema>()
    for (const [key, value] of Object.entries(registry)) {
      schemasByType.set(key, componentSchemaToFormSchemaProps(value.schema))
    }
    return schemasByType
  }, [registry])

  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)

  const node = useNode(doc, selectedNodeId)
  const externalData = useStoreExternalData(externalDataStore, selectedNodeId)
  const staleFields = useStaleFields(externalDataStore, selectedNodeId)

  const handleRefreshNode = useCallback(() => {
    if (!externalDataStore || !selectedNodeId) return
    externalDataStore.refreshNode(selectedNodeId)
  }, [externalDataStore, selectedNodeId])

  const handleRefreshField = useCallback(
    (fieldPath: string) => {
      if (!externalDataStore || !selectedNodeId) return
      externalDataStore.refreshField(selectedNodeId, fieldPath)
    },
    [externalDataStore, selectedNodeId],
  )

  const getProxy = useCallback(
    () => (node?.props as Record<string, unknown> | undefined) ?? null,
    [node?.props],
  )
  const { pendingFormData, setPendingFormData, handleChange } =
    useYjsFormBinding(getProxy)

  useEffect(() => {
    setPendingFormData(null)
  }, [selectedNodeId, setPendingFormData])

  const currentPropsJson = useMemo(
    () => (node?.props ? getFormSnapshot(node.props) : undefined),
    [node],
  )

  const hasExternalFields = useMemo(() => {
    if (!node?.type || !currentPropsJson) return false
    const schema = registry[node.type]?.schema

    if (!schema) return false

    return schema.externalFields.some((descriptor) =>
      isDescriptorInScope(currentPropsJson, descriptor),
    )
  }, [registry, node?.type, currentPropsJson])

  const currentSelectedTypeProps = useMemo(
    () => (node?.type ? allSchemas.get(node?.type) : null),
    [allSchemas, node?.type],
  )

  const formData = pendingFormData ?? currentPropsJson

  return (
    <>
      {currentSelectedTypeProps && (
        <FormCustomControls>
          <ExternalDataProvider
            externalData={externalData}
            onRefreshField={handleRefreshField}
            staleFields={staleFields}
            hasExternalFields={hasExternalFields}
            onRefreshNode={handleRefreshNode}
          >
            <YjsFormProvider
              proxy={node?.props ?? null}
              deferStructural={pendingFormData !== null}
            >
              <JsonForm
                idPrefix="root"
                formData={formData}
                schema={currentSelectedTypeProps.jsonSchema}
                uiSchema={currentSelectedTypeProps.uiSchema}
                validator={currentSelectedTypeProps.validator}
                onChange={handleChange}
              />
            </YjsFormProvider>
          </ExternalDataProvider>
        </FormCustomControls>
      )}
    </>
  )
}

export const ComponentPropsForm = memo(
  ComponentPropsFormInner,
) as typeof ComponentPropsFormInner
