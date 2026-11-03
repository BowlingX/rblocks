import type { SchemaRegistry } from '@rblocks/core/cms'

import { nodeIconOf } from '@rblocks/core/internal/editor/node-icon.jsx'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { Graphic, OutlineRow } from '#protocol'

import { graphicOf } from '#render'

type RowKind = OutlineRow['kind']

function iconKey(registry: SchemaRegistry, kind: RowKind, type: string) {
  if (kind === 'slot') return 'slot'
  return ownValue(registry, type)?.treeIcon ? `component:${type}` : 'component'
}

export interface OutlineGraphic {
  /** Names the icon in `outline.snapshot` icons. */
  key: string
  /** Null for an icon that is not one svg. */
  graphic: Graphic | null
}

/** The row icons of documents of `registry`, as the structure tree shows them, each serialized once. */
export function outlineIcons(registry: SchemaRegistry) {
  const graphics = new Map<string, Graphic | null>()
  return (kind: RowKind, type: string): OutlineGraphic => {
    const key = iconKey(registry, kind, type)
    const graphic = getOrCreate(graphics, key, () =>
      graphicOf(nodeIconOf(registry, kind, type)),
    )
    return { key, graphic }
  }
}
