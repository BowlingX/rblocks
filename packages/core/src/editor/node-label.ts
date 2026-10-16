import type { IntlShape } from 'react-intl'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { ownValue } from '#utils/own-value.js'

import { messages } from './node-label.lang.js'

function slotLabel(node: NodeData, intl: IntlShape) {
  return intl.formatMessage(messages.slotLabel, {
    name: node.slotName || 'slot',
  })
}

function symbolRefLabel(
  nodeId: string,
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
) {
  const symbolId = doc.getSymbolRefId(nodeId)
  if (!symbolId) return intl.formatMessage(messages.symbol)
  return doc.getSymbolName(symbolId) ?? intl.formatMessage(messages.symbol)
}

function fallbackLabel(node: NodeData, registry: SchemaRegistry) {
  return ownValue(registry, node.type)?.displayLabel ?? node.type
}

function typedLabel(
  nodeId: string,
  node: NodeData,
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
) {
  if (node.type === NODE_TYPE_SYMBOL_REF)
    return symbolRefLabel(nodeId, doc, intl)
  return fallbackLabel(node, doc.registry)
}

/** The outline's name for a node: its given name, else the slot, symbol or component label. */
export function getNodeLabel(
  nodeId: string,
  node: NodeData,
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
) {
  if (node.type === NODE_TYPE_SLOT) return slotLabel(node, intl)
  return doc.getNodeName(nodeId) ?? typedLabel(nodeId, node, doc, intl)
}
