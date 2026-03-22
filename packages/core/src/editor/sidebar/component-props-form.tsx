import type { IChangeEvent } from '@rjsf/core'
import { get, set } from 'es-toolkit/compat'
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  type ExternalDataStore,
  isDescriptorInScope,
  type NodeExternalData,
  type PageRendererProps,
  type SchemaRegistry,
  useNode,
} from '#cms'
import { type ConvertedSchema, componentSchemaToJsonSchema } from '#schema'
import {
  ExternalDataProvider,
  JsonForm,
  YjsFormProvider,
} from '#ui/form/json-form'
import { useEditorStore } from '../store'

/**
 * RJSF IDs follow the pattern: "root_fieldName_nestedField_0_arrayItemField"
 */
function rjsfIdToPath(id: string | undefined) {
  if (!id) return []
  const withoutRoot = id.replace(/^root_?/, '')
  if (!withoutRoot) return []
  return withoutRoot.split('_')
}

export function useStoreExternalData<TRegistry extends SchemaRegistry>(
  store: ExternalDataStore<TRegistry> | undefined,
  nodeId: string | null,
): NodeExternalData | undefined {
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

    if (!store || !nodeId) return undefined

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
): string[] {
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

// Note: RJSF returns paths like ['blocks', '0', '', 'anyof', 'select'] for union changes,
// in this case we have to resolve them to ['blocks', '0']
const resolvePath = (path: string[]) => {
  const endIndex = path.indexOf('')
  return endIndex === -1 ? path : path.slice(0, endIndex)
}

function ComponentPropsFormInner<TRegistry extends SchemaRegistry>({
  doc,
  registry,
  externalDataStore,
}: PageRendererProps<TRegistry>) {
  const allSchemas = useMemo(() => {
    const schemasByType = new Map<string, ConvertedSchema>()
    for (const [key, value] of Object.entries(registry)) {
      schemasByType.set(key, componentSchemaToJsonSchema(value.schema))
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

  // Pending form data when there are validation errors
  const [pendingFormData, setPendingFormData] = useState<Record<
    string,
    unknown
  > | null>(null)

  // Reset pending state only when selection changes (not when props update from collaborators)
  useEffect(() => {
    setPendingFormData(null)
  }, [selectedNodeId])

  // Current props snapshot - updates when node props change
  const currentPropsJson = useMemo(
    () => node?.props?.toJSON() ?? undefined,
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

  const handleChange = useCallback(
    (data: IChangeEvent, id: string | undefined) => {
      if (!node?.props || !id) return

      const hasErrors = data.errors.length > 0

      if (hasErrors) {
        // Store intermediate state until errors are cleared
        setPendingFormData(data.formData)
      } else {
        if (pendingFormData !== null) {
          // Errors just cleared — apply the full pending state
          for (const key of Object.keys(data.formData)) {
            node.props[key] = data.formData[key]
          }
          setPendingFormData(null)
        } else {
          // No pending state, apply incremental update
          const path = rjsfIdToPath(id)
          if (path.length === 0) return

          const nextPath = resolvePath(path)

          const newValue = get(data.formData, nextPath)

          set(node.props, nextPath, newValue)
        }
      }
    },
    [node?.props, pendingFormData],
  )

  // Use pending data while editing with errors, otherwise use the proxy snapshot
  const formData = pendingFormData ?? currentPropsJson

  return (
    <>
      {currentSelectedTypeProps && (
        <ExternalDataProvider
          externalData={externalData}
          onRefreshField={handleRefreshField}
          staleFields={staleFields}
          hasExternalFields={hasExternalFields}
          onRefreshNode={handleRefreshNode}
        >
          <YjsFormProvider proxy={node?.props ?? null}>
            <JsonForm
              formData={formData}
              schema={currentSelectedTypeProps.jsonSchema}
              uiSchema={currentSelectedTypeProps.uiSchema}
              customValidate={currentSelectedTypeProps.validate}
              onChange={handleChange}
            />
          </YjsFormProvider>
        </ExternalDataProvider>
      )}
    </>
  )
}

export const ComponentPropsForm = memo(
  ComponentPropsFormInner,
) as typeof ComponentPropsFormInner
