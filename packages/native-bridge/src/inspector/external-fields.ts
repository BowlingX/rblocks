import {
  anyExternalFieldInScope,
  type ExternalDataStore,
  type PageDocument,
  type SchemaRegistry,
  scopedFieldPaths,
} from '@rblocks/core/cms'
import { getFormSnapshot } from '@rblocks/core/internal/cms/renderer/props-cache.js'
import { failureMessage } from '@rblocks/core/internal/utils/failure-message.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { ExternalField } from '#protocol'

import { BridgeError } from '#transport'

type Doc = PageDocument<SchemaRegistry>

type Store = ExternalDataStore<SchemaRegistry>

type Path = ExternalField['path']

export type NodeSchema = SchemaRegistry[string]

function protocolPaths(props: Record<string, unknown>, schema: NodeSchema) {
  return new Map(
    Array.from(
      scopedFieldPaths(props, schema.externalFields),
      ({ descriptor, path, fieldPath }) => [
        fieldPath,
        path.map((segment, i): Path[number] =>
          descriptor.path[i] === '*' ? Number(segment) : segment,
        ),
      ],
    ),
  )
}

/** The schema of a node that has external fields; null for any other. */
export function externalSchema(doc: Doc, nodeId: string): NodeSchema | null {
  const schema = ownValue(doc.registry, doc.getNodeType(nodeId))
  return schema?.externalFields.length ? schema : null
}

/** What `inspector.external` reports of a node with `schema`, leaving out what the store keeps of fields out of scope. */
export function externalStatus(
  doc: Doc,
  store: Store,
  nodeId: string,
  schema: NodeSchema,
) {
  const props = getFormSnapshot(doc.getNodeProps(nodeId)) ?? {}
  const paths = protocolPaths(props, schema)
  const fields: ExternalField[] = []
  for (const [fieldPath, { status, error }] of Object.entries(
    store.getNodeExternalData(nodeId) ?? {},
  )) {
    const path = paths.get(fieldPath)
    if (!path) continue
    const field: ExternalField = { path, status }
    if (status === 'error') field.error = failureMessage(error)
    fields.push(field)
  }
  return {
    nodeId,
    inScope: anyExternalFieldInScope(schema, props),
    fields,
    stale: store
      .getStaleFields(nodeId)
      .map((fieldPath) => paths.get(fieldPath))
      .filter((path) => path !== undefined),
  }
}

/** What `inspector.external` reports of the node now; undefined for a node without external fields, and without a store. */
export function describedExternal(
  doc: Doc,
  store: Store | undefined,
  nodeId: string,
) {
  if (!store) return
  const schema = externalSchema(doc, nodeId)
  return schema ? externalStatus(doc, store, nodeId, schema) : undefined
}

/** Starts loading the node's external field at `path` again, or every one in scope for a null path. */
export function refreshExternal(
  doc: Doc,
  store: Store | undefined,
  nodeId: string,
  path: Path | null,
) {
  if (!store) {
    throw new BridgeError({
      code: 'unsupported',
      message: 'This page loads no external data',
    })
  }
  if (!doc.getNodeType(nodeId)) {
    throw new BridgeError({ code: 'not_found', message: `No node ${nodeId}` })
  }
  if (path === null) store.refreshNode(nodeId)
  else void store.refreshField(nodeId, path.join('.'))
  return {}
}
