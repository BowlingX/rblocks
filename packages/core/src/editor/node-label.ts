import type { IntlShape } from 'react-intl'

import type { NodeData, PageDocument, SchemaRegistry } from '#cms'

import { outlineLabelKey } from '#cms/document/outline.js'

import { messages } from './node-label.lang.js'

/** The outline's name for a node: its given name, else the slot, symbol or component label. */
export function getNodeLabel(
  nodeId: string,
  node: NodeData,
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
) {
  const key = outlineLabelKey(doc, nodeId, node)
  if (key.kind === 'text') return key.text
  return key.kind === 'slot'
    ? intl.formatMessage(messages.slotLabel, { name: key.slotName })
    : intl.formatMessage(messages.symbol)
}
