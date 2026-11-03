import { createElement, type ReactNode } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'

import { ownValue } from '@rblocks/core/internal/utils/own-value.js'
import { Atom, Component } from 'lucide-react'

import type { Graphic } from '#protocol'

import { graphicOf } from '#render'

type OutlineRowKind = 'component' | 'slot'

interface OutlineIcon {
  /** Names the icon in `outline.snapshot` icons. */
  key: string
  element: ReactNode
}

const SLOT_ICON: OutlineIcon = { key: 'slot', element: createElement(Atom) }
const COMPONENT_ICON: OutlineIcon = {
  key: 'component',
  element: createElement(Component),
}

/** The icon of an outline row, as the structure tree shows it: the schema's `treeIcon`, else a slot or component icon. */
function outlineIcon(
  registry: SchemaRegistry,
  kind: OutlineRowKind,
  type: string,
): OutlineIcon {
  if (kind === 'slot') return SLOT_ICON
  const treeIcon = ownValue(registry, type)?.treeIcon
  return treeIcon
    ? { key: `component:${type}`, element: treeIcon }
    : COMPONENT_ICON
}

export interface OutlineGraphic {
  key: string
  /** Null for an icon that is not one svg. */
  graphic: Graphic | null
}

/** The row icons of documents of `registry`, each serialized once. */
export function outlineIcons(registry: SchemaRegistry) {
  const graphics = new Map<string, Graphic | null>()
  return (kind: OutlineRowKind, type: string): OutlineGraphic => {
    const { key, element } = outlineIcon(registry, kind, type)
    if (!graphics.has(key)) graphics.set(key, graphicOf(element))
    return { key, graphic: graphics.get(key) ?? null }
  }
}
