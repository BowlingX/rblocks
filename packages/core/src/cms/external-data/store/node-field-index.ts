import type { ComponentSchemaInput, ExternalFieldDescriptor } from '#schema'

import {
  NODE_TYPE_SLOT,
  type PageDocument,
  type SchemaRegistry,
} from '../../document.js'
import {
  expandWildcardPaths,
  matchesWildcardPath,
  pathKey,
} from '../../wildcard-paths.js'
import { isDescriptorInScope } from '../scope.js'

export interface ScopedFieldPath {
  descriptor: ExternalFieldDescriptor
  path: string[]
  fieldPath: string
  props: Record<string, unknown>
}

export function createNodeFieldIndex(doc: PageDocument<SchemaRegistry>) {
  const nodeDocCache = new Map<string, PageDocument<SchemaRegistry>>()

  function getExternalFieldsForType(
    nodeType: string,
  ): ExternalFieldDescriptor[] | null {
    const schema = doc.registry[nodeType] as
      | (ComponentSchemaInput & { externalFields?: ExternalFieldDescriptor[] })
      | undefined
    return schema?.externalFields?.length ? schema.externalFields : null
  }

  function invalidateDocCache() {
    nodeDocCache.clear()
  }

  function docForNode(nodeId: string): PageDocument<SchemaRegistry> | null {
    const cached = nodeDocCache.get(nodeId)
    if (cached && cached.getNodeType(nodeId)) return cached

    nodeDocCache.delete(nodeId)
    for (const d of doc.allDocs()) {
      if (d.getNodeType(nodeId)) {
        nodeDocCache.set(nodeId, d)
        return d
      }
    }
    return null
  }

  function getNodeExternalFields(nodeId: string): {
    fields: ExternalFieldDescriptor[]
    props: Record<string, unknown>
  } | null {
    const ownerDoc = docForNode(nodeId)
    if (!ownerDoc) return null

    const type = ownerDoc.getNodeType(nodeId)
    if (!type || type === NODE_TYPE_SLOT) return null

    const fields = getExternalFieldsForType(type)
    if (!fields) return null

    const node = ownerDoc.getNode(nodeId)
    if (!node?.props) return null

    return { fields, props: node.props as Record<string, unknown> }
  }

  function* inScopeFieldPaths(nodeId: string): Generator<ScopedFieldPath> {
    const ext = getNodeExternalFields(nodeId)
    if (!ext) return
    const { fields, props } = ext
    for (const descriptor of fields) {
      if (!isDescriptorInScope(props, descriptor)) continue
      for (const path of expandWildcardPaths(props, descriptor.path)) {
        yield { descriptor, path, fieldPath: pathKey(path), props }
      }
    }
  }

  function findFieldDescriptor(nodeId: string, fieldPath: string) {
    const ext = getNodeExternalFields(nodeId)
    if (!ext) return null

    const path = fieldPath.split('.')
    const descriptor = ext.fields.find((d) => matchesWildcardPath(path, d.path))
    if (!descriptor) return null

    return { ext, path, descriptor }
  }

  return {
    invalidateDocCache,
    getNodeExternalFields,
    inScopeFieldPaths,
    findFieldDescriptor,
  }
}

export type NodeFieldIndex = ReturnType<typeof createNodeFieldIndex>
