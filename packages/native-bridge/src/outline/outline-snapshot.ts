import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  type OutlineLabelKey,
  outlineRows,
} from '@rblocks/core/cms/document.js'

import type { OutlineRow } from '#protocol'

import { outlineIconKey } from './outline-icons.js'

/** Every node below the document root with its label and icon key. */
export function outlineSnapshot(
  doc: PageDocument<SchemaRegistry>,
  label: (key: OutlineLabelKey) => string,
): OutlineRow[] {
  return outlineRows(doc).map((row) =>
    Object.assign(row, {
      label: label(row.labelKey),
      icon: outlineIconKey(
        doc.registry,
        row.kind,
        doc.getNodeType(row.id) ?? '',
      ),
    }),
  )
}
