import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import {
  type OutlineLabelKey,
  outlineRows,
} from '@rblocks/core/cms/document.js'

import type { Graphic, OutlineRow } from '#protocol'

import type { OutlineGraphic } from './outline-icons.js'

export interface OutlinePresentation {
  label: (key: OutlineLabelKey) => string
  icon: (kind: OutlineRow['kind'], type: string) => OutlineGraphic
}

/** Every node below the document root with its label and icon, and each icon once. */
export function outlineSnapshot(
  doc: PageDocument<SchemaRegistry>,
  { label, icon }: OutlinePresentation,
) {
  const icons: Record<string, Graphic> = {}
  const rows = outlineRows(doc).map((row): OutlineRow => {
    const { key, graphic } = icon(row.kind, doc.getNodeType(row.id) ?? '')
    if (graphic) icons[key] = graphic
    return Object.assign(row, {
      label: label(row.labelKey),
      icon: graphic ? key : null,
    })
  })
  return { rows, icons }
}
