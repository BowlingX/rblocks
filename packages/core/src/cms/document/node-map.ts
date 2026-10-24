import * as Y from 'yjs'

import type { Ytree } from '#yjs'

import { NODE_TYPE_SLOT, NODE_TYPE_SYMBOL_REF, type NodeType } from './types.js'

type NodeMapValue = string | PropsMap | MetaMap
export type NodeMap = Y.Map<NodeMapValue>
export type PropsMap = Y.Map<unknown>
export type MetaMap = Y.Map<string>

export type NodeValues = Y.Map<NodeMap | null>
export type NodeTree = Ytree<NodeMap>

export function nodeMapType(nodeMap: NodeMap): NodeType {
  return nodeMap.get('type') as NodeType
}

export function nodeTypeIn(values: NodeValues, nodeId: string) {
  const nodeMap = values.get(nodeId)
  return nodeMap ? nodeMapType(nodeMap) : undefined
}

export function nodeMapProps(nodeMap: NodeMap): PropsMap | undefined {
  return nodeMap.get('props') as PropsMap | undefined
}

export function nodeMapSlotName(nodeMap: NodeMap): string | undefined {
  return nodeMap.get('slotName') as string | undefined
}

export function nodeMapMeta(nodeMap: NodeMap): MetaMap {
  return nodeMap.get('meta') as MetaMap
}

export function createComponentNodeMap(
  type: string,
  propsMap: PropsMap,
): NodeMap {
  return new Y.Map<NodeMapValue>([
    ['type', type],
    ['props', propsMap],
    ['meta', new Y.Map<string>()],
  ])
}

export function createSlotNodeMap(slotName: string): NodeMap {
  return new Y.Map<NodeMapValue>([
    ['type', NODE_TYPE_SLOT],
    ['slotName', slotName],
    ['props', new Y.Map()],
    ['meta', new Y.Map<string>()],
  ])
}

export function createSymbolRefNodeMap(symbolId: string): NodeMap {
  return new Y.Map<NodeMapValue>([
    ['type', NODE_TYPE_SYMBOL_REF],
    ['symbolId', symbolId],
    ['props', new Y.Map()],
    ['meta', new Y.Map<string>()],
  ])
}

export function symbolRefId(nodeMap: NodeMap): string | null {
  return (nodeMap.get('symbolId') as string) ?? null
}
