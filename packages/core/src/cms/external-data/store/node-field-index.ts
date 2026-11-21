import type { ExternalFieldDescriptor } from '#schema'

import {
  NODE_TYPE_SLOT,
  type PageDocument,
  type SchemaRegistry,
} from '#cms/document.js'
import { allDocsOf } from '#cms/document/create-page-document.js'
import {
  type ScopedFieldPath as ScopedFieldPathBase,
  descriptorAt,
  externalFieldsOf,
  hasInputAt,
  loadableFieldPaths,
  refetchDescriptorAt,
} from '#cms/external-data/scope.js'
import { ownValue } from '#utils/own-value.js'

export interface ScopedFieldPath extends ScopedFieldPathBase {
  props: Record<string, unknown>
}

function createNodeDocLookup(doc: PageDocument<SchemaRegistry>) {
  const nodeDocCache = new Map<string, PageDocument<SchemaRegistry>>()

  function docForNode(nodeId: string): PageDocument<SchemaRegistry> | null {
    const cached = nodeDocCache.get(nodeId)
    if (cached && cached.getNodeType(nodeId)) return cached

    nodeDocCache.delete(nodeId)
    for (const d of allDocsOf(doc)) {
      if (d.getNodeType(nodeId)) {
        nodeDocCache.set(nodeId, d)
        return d
      }
    }
    return null
  }

  return { docForNode, invalidate: () => nodeDocCache.clear() }
}

export function createNodeFieldIndex(doc: PageDocument<SchemaRegistry>) {
  const docs = createNodeDocLookup(doc)

  function getExternalFieldsForType(
    nodeType: string,
  ): ExternalFieldDescriptor[] | null {
    const schema = ownValue(doc.registry, nodeType)
    if (!schema) return null
    const fields = externalFieldsOf(schema)
    return fields.length > 0 ? fields : null
  }

  function getNodeExternalFields(nodeId: string): {
    fields: ExternalFieldDescriptor[]
    props: Record<string, unknown>
  } | null {
    const ownerDoc = docs.docForNode(nodeId)
    if (!ownerDoc) return null

    const type = ownerDoc.getNodeType(nodeId)
    if (!type || type === NODE_TYPE_SLOT) return null

    const fields = getExternalFieldsForType(type)
    if (!fields) return null

    const node = ownerDoc.getNode(nodeId)
    if (!node?.props) return null

    return { fields, props: node.props as Record<string, unknown> }
  }

  function* loadableFields(nodeId: string): Generator<ScopedFieldPath> {
    const ext = getNodeExternalFields(nodeId)
    if (!ext) return
    for (const scoped of loadableFieldPaths(ext.props, ext.fields)) {
      yield { ...scoped, props: ext.props }
    }
  }

  function findLoadableField(nodeId: string, fieldPath: string) {
    const ext = getNodeExternalFields(nodeId)
    if (!ext) return null

    const path = fieldPath.split('.')
    const descriptor = descriptorAt(ext.props, ext.fields, path)
    if (!descriptor || !hasInputAt(ext.props, path)) return null

    return { ext, path, descriptor }
  }

  function findRefetchDescriptor(nodeId: string, fieldPath: string) {
    const ext = getNodeExternalFields(nodeId)
    const path = fieldPath.split('.')
    return ext && refetchDescriptorAt(ext.props, ext.fields, path)
  }

  return {
    invalidateDocCache: docs.invalidate,
    getNodeExternalFields,
    loadableFields,
    findLoadableField,
    findRefetchDescriptor,
  }
}

export type NodeFieldIndex = ReturnType<typeof createNodeFieldIndex>
