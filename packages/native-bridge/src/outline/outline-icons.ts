import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { nodeIconOf } from '@rblocks/core/internal/editor/node-icon.jsx'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { Graphic, OutlineRow } from '#protocol'

import { graphicOf } from '#render'

type RowKind = OutlineRow['kind']

/** The key of a row's icon, shared by every row that shows the same icon. */
export function outlineIconKey(
  registry: SchemaRegistry,
  kind: RowKind,
  type: string,
) {
  if (kind === 'slot') return 'slot'
  return ownValue(registry, type)?.treeIcon ? `component:${type}` : 'component'
}

async function iconEntry(
  doc: PageDocument<SchemaRegistry>,
  { id, kind, icon }: OutlineRow,
) {
  const element = nodeIconOf(doc.registry, kind, doc.getNodeType(id) ?? '')
  const graphic = await graphicOf(element).catch(() => null)
  return graphic ? [[icon, graphic] as const] : []
}

/** Sends the icon of each key once: renders it the first time rows show the key and hands the svg ones of a batch to `send` together, unless `signal` aborted meanwhile. */
export function outlineIconSender(
  doc: PageDocument<SchemaRegistry>,
  send: (icons: Record<string, Graphic>) => void,
  signal: AbortSignal,
) {
  const known = new Set<string>()
  return async (rows: readonly OutlineRow[]) => {
    const fresh = new Map<string, OutlineRow>()
    for (const row of rows) {
      if (!known.has(row.icon)) fresh.set(row.icon, row)
      known.add(row.icon)
    }
    if (fresh.size === 0) return
    const entries = await Promise.all(
      [...fresh.values()].map((row) => iconEntry(doc, row)),
    )
    const icons = Object.fromEntries(entries.flat())
    if (Object.keys(icons).length > 0 && !signal.aborted) send(icons)
  }
}
