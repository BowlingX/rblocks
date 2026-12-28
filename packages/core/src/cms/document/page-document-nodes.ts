import { get } from 'es-toolkit/compat'
import * as Y from 'yjs'

import { getFieldMeta } from '#schema/field-meta.js'
import { type CMSFieldMeta, getSchemaAtPath } from '#schema/meta'
import { parseIndexSegment } from '#utils/index-segment.js'
import { ownValue } from '#utils/own-value.js'
import { setPath } from '#utils/set-path'
import { createYMapProxy, isListContainer, resolveListSegment } from '#yjs'

import type { PageDocumentContext } from './page-document-context.js'

import {
  nodeMapMeta,
  nodeMapProps,
  nodeMapSlotName,
  nodeMapType,
  nodeTypeIn,
  symbolRefId,
} from './node-map.js'
import {
  type AnyPropsOf,
  type InternalNodeType,
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type PropsForType,
  type SchemaRegistry,
} from './types.js'

function resolveYjsFieldPath(root: Y.Map<unknown>, fieldPath: string): unknown {
  let current: unknown = root

  for (const part of fieldPath.split('.')) {
    if (isListContainer(current)) {
      current = resolveListSegment(current, part)
      if (current === undefined) return null
    } else if (current instanceof Y.Map) {
      current = current.get(part)
    } else if (current instanceof Y.Array) {
      const index = parseIndexSegment(part)
      if (index === undefined) return null
      current = current.get(index)
    } else {
      return null
    }
  }

  return current
}

/** The richtext fragment at a field path of `root`, whose list segments are ids or indexes; null where it holds none. */
export function richTextFragmentIn(root: Y.Map<unknown>, fieldPath: string) {
  const resolved = resolveYjsFieldPath(root, fieldPath)
  return resolved instanceof Y.XmlFragment ? resolved : null
}

function propsMapOf(
  { values }: PageDocumentContext<SchemaRegistry>,
  nodeId: string,
) {
  const nodeMap = values.get(nodeId)
  return nodeMap ? nodeMapProps(nodeMap) : undefined
}

function nodePropsProxy<TRegistry extends SchemaRegistry>(
  ctx: PageDocumentContext<TRegistry>,
  nodeId: string,
) {
  const propsMap = propsMapOf(ctx, nodeId)
  return propsMap
    ? createYMapProxy<AnyPropsOf<TRegistry>>(propsMap, ctx.proxyConfig)
    : null
}

export function createNodeReadOps<TRegistry extends SchemaRegistry>(
  ctx: PageDocumentContext<TRegistry>,
) {
  type ComponentType = keyof TRegistry & string
  const { values, tree, proxyConfig } = ctx

  return {
    getNodeName(nodeId: string) {
      const nodeMap = values.get(nodeId)
      return nodeMap ? (nodeMapMeta(nodeMap).get('name') ?? null) : null
    },

    getNodeType(nodeId: string): (ComponentType | InternalNodeType) | null {
      return (nodeTypeIn(values, nodeId) as ComponentType | undefined) ?? null
    },

    getNode(nodeId: string): NodeData<ComponentType> | null {
      const nodeMap = values.get(nodeId)
      if (!nodeMap) return null

      const type = nodeMapType(nodeMap)
      const propsMap = nodeMapProps(nodeMap)
      const props = propsMap ? createYMapProxy(propsMap, proxyConfig) : null

      if (type === NODE_TYPE_SLOT) {
        return {
          type: NODE_TYPE_SLOT,
          props,
          slotName: nodeMapSlotName(nodeMap)!,
        }
      }
      if (type === NODE_TYPE_SYMBOL_REF) {
        return {
          type: NODE_TYPE_SYMBOL_REF,
          props,
          symbolId: symbolRefId(nodeMap)!,
        }
      }
      return { type: type as ComponentType, props }
    },

    getAllNodeIds(): IterableIterator<string> {
      return values.keys()
    },

    /** @param nodeId - A node ID or slot ID (`${nodeId}:${slotName}`) to get children of */
    getChildren(nodeId: string): string[] {
      return tree.getNodeChildrenFromKey(nodeId)
    },

    getNodeProps(nodeId: string): AnyPropsOf<TRegistry> | null {
      return nodePropsProxy(ctx, nodeId)
    },
  }
}

function fieldSchemaOf<TRegistry extends SchemaRegistry>(
  { values, registry }: PageDocumentContext<TRegistry>,
  nodeId: string,
  fieldPath: string,
) {
  const nodeMap = values.get(nodeId)
  const schema = nodeMap ? ownValue(registry, nodeMapType(nodeMap)) : undefined
  return schema ? getSchemaAtPath(schema.props, fieldPath) : null
}

export function createFieldOps<TRegistry extends SchemaRegistry>(
  ctx: PageDocumentContext<TRegistry>,
) {
  type ComponentType = keyof TRegistry & string
  const { ydoc, values } = ctx

  return {
    setNodeName(nodeId: string, name: string) {
      const nodeMap = values.get(nodeId)
      if (nodeMap) ydoc.transact(() => nodeMapMeta(nodeMap).set('name', name))
    },

    getRichTextFragment(nodeId: string, fieldPath: string) {
      const propsMap = propsMapOf(ctx, nodeId)
      return propsMap ? richTextFragmentIn(propsMap, fieldPath) : null
    },

    /** Read a single prop value at a dot-separated field path. */
    getNodeField(nodeId: string, fieldPath: string): unknown {
      const props = nodePropsProxy(ctx, nodeId)
      return props ? get(props, fieldPath) : undefined
    },

    /**
     * Write a single prop value at a dot-separated field path, creating
     * missing intermediate objects like the sidebar form does.
     */
    setNodeField(nodeId: string, fieldPath: string, value: unknown) {
      const props = nodePropsProxy(ctx, nodeId)
      if (!props) return
      setPath(props, fieldPath.split('.'), value)
    },

    getNodeFieldMeta(nodeId: string, fieldPath: string): CMSFieldMeta | null {
      const schema = fieldSchemaOf(ctx, nodeId, fieldPath)
      return schema ? (getFieldMeta(schema) ?? null) : null
    },

    updateNode<TType extends ComponentType>(
      nodeId: string,
      props: Partial<PropsForType<TRegistry, TType>>,
    ) {
      const target = nodePropsProxy(ctx, nodeId)
      if (!target) return

      ydoc.transact(() => {
        for (const [key, value] of Object.entries(props)) {
          setPath(target, [key], value)
        }
      })
    },
  }
}
