import {
  type ExternalDataStore,
  loadableFieldPaths,
  type PageDocument,
  type SchemaRegistry,
} from '@rblocks/core/cms'
import { getFormSnapshot } from '@rblocks/core/internal/cms/renderer/props-cache.js'
import { failureMessage } from '@rblocks/core/internal/utils/failure-message.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'
import { itemIdOf } from '@rblocks/core/internal/yjs/proxy/utils.js'
import { get } from 'es-toolkit/compat'

import type { ExternalField, ExternalItem } from '#protocol'

import { BridgeError } from '#transport'

type Doc = PageDocument<SchemaRegistry>

type Store = ExternalDataStore<SchemaRegistry>

type Path = ExternalField['path']

export type NodeSchema = SchemaRegistry[string]

function protocolPaths(props: Record<string, unknown>, schema: NodeSchema) {
  return new Map(
    Array.from(
      loadableFieldPaths(props, schema.externalFields),
      ({ descriptor, path, fieldPath }) => [
        fieldPath,
        path.map((segment, i): Path[number] =>
          descriptor.path[i] === '*' ? Number(segment) : segment,
        ),
      ],
    ),
  )
}

const itemPathsOn = (path: Path) =>
  path.flatMap((segment, i) =>
    typeof segment === 'number' ? [path.slice(0, i + 1)] : [],
  )

/** The list items `paths` pass through that have an `__id`, once each. */
function itemsOn(props: Record<string, unknown>, paths: Path[]) {
  const items = new Map<string, ExternalItem>()
  for (const path of paths.flatMap((reported) => itemPathsOn(reported))) {
    const id = itemIdOf(get(props, path))
    if (id !== undefined) items.set(path.join('.'), { path, id })
  }
  return [...items.values()]
}

/** The schema of a node that has external fields; null for any other. */
export function externalSchema(doc: Doc, nodeId: string): NodeSchema | null {
  const schema = ownValue(doc.registry, doc.getNodeType(nodeId))
  return schema?.externalFields.length ? schema : null
}

/** What `inspector.external` reports of a node with `schema`: its fields that have an input, under the union options the props chose. */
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
  const stale = store
    .getStaleFields(nodeId)
    .map((fieldPath) => paths.get(fieldPath))
    .filter((path) => path !== undefined)
  return {
    nodeId,
    inScope: paths.size > 0,
    fields,
    stale,
    items: itemsOn(props, [...fields.map((field) => field.path), ...stale]),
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
