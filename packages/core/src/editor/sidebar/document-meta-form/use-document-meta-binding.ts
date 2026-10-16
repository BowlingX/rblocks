import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react'

import type * as Y from 'yjs'

import type { DocumentSchema, DocumentTypeRegistry } from '#schema'
import type { YMapProxy } from '#yjs'

import { type PageDocument, type SchemaRegistry, getFormSnapshot } from '#cms'
import {
  componentSchemaToFormSchemaProps,
  type ConvertedSchema,
} from '#ui/form/json-form/json-schema'
import { ownValue } from '#utils/own-value.js'

function useYMapVersion(map: Y.Map<unknown> | null) {
  const versionRef = useRef(0)
  const subscribe = useCallback(
    (cb: () => void) => {
      if (!map) return () => {}
      const handler = () => {
        versionRef.current++
        cb()
      }
      map.observeDeep(handler)
      return () => map.unobserveDeep(handler)
    },
    [map],
  )
  return useSyncExternalStore(
    subscribe,
    () => versionRef.current,
    () => versionRef.current,
  )
}

interface DocumentMetaBinding {
  schema: DocumentSchema | null
  convertedSchema: ConvertedSchema | null
  metaFieldsProxy: YMapProxy<Record<string, unknown>> | null
  currentJson: Record<string, unknown> | undefined
}

const EMPTY_BINDING: DocumentMetaBinding = {
  schema: null,
  convertedSchema: null,
  metaFieldsProxy: null,
  currentJson: undefined,
}

function lookupSchema(
  rootDoc: PageDocument<SchemaRegistry> | null,
  registry: DocumentTypeRegistry | undefined,
) {
  const docType = rootDoc?.getDocType()
  if (!docType) return null
  return ownValue(registry, docType) ?? null
}

function extractMetaFields(rootDoc: PageDocument<SchemaRegistry>) {
  if (!rootDoc.getMetaFields()) return { proxy: null, json: {} }
  const proxy = rootDoc.getMetaFieldsProxy()
  return { proxy, json: getFormSnapshot(proxy) ?? {} }
}

function resolveBinding(
  rootDoc: PageDocument<SchemaRegistry> | null,
  documentTypeRegistry: DocumentTypeRegistry | undefined,
) {
  if (!rootDoc) return EMPTY_BINDING
  const schema = lookupSchema(rootDoc, documentTypeRegistry)
  if (!schema) return EMPTY_BINDING
  const { proxy, json } = extractMetaFields(rootDoc)
  return {
    schema,
    convertedSchema: componentSchemaToFormSchemaProps({
      type: schema.type,
      props: schema.meta,
      defaultValues: schema.defaultMeta,
    }),
    metaFieldsProxy: proxy,
    currentJson: json,
  }
}

/**
 * Resolves the document type schema, its RJSF representation, and the
 * Yjs-backed meta-fields proxy for the active document. Re-runs whenever the
 * doc's `meta` Y.Map changes (including initial sync of `meta.type` and
 * `meta.fields`).
 */
export function useDocumentMetaBinding(
  rootDoc: PageDocument<SchemaRegistry> | null,
  documentTypeRegistry: DocumentTypeRegistry | undefined,
) {
  const metaMap = useMemo(() => rootDoc?.getMeta() ?? null, [rootDoc])
  const version = useYMapVersion(metaMap)

  return useMemo(() => {
    void version
    return resolveBinding(rootDoc, documentTypeRegistry)
  }, [rootDoc, documentTypeRegistry, version])
}
