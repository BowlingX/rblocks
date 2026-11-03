import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { IntlShape } from 'react-intl'

import {
  type OutlineLabelKey,
  outlineLabelKey,
} from '@rblocks/core/cms/document.js'
import { messages } from '@rblocks/core/internal/editor/node-label.lang.js'

/** The text of an outline label key, with slot and symbol placeholders localized. */
export function localizedLabel(key: OutlineLabelKey, intl: IntlShape) {
  if (key.kind === 'text') return key.text
  return key.kind === 'slot'
    ? intl.formatMessage(messages.slotLabel, { name: key.slotName })
    : intl.formatMessage(messages.symbol)
}

/** The outline's name for a component: its given name, else its symbol or component label. */
export function componentLabel(
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
  nodeId: string,
) {
  const type = doc.getNodeType(nodeId) ?? ''
  return localizedLabel(outlineLabelKey(doc, nodeId, { type }), intl)
}
