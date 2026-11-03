import type { ReactNode } from 'react'

import { Atom, Component } from 'lucide-react'

import type { SchemaRegistry } from '#cms'

import { ownValue } from '#utils/own-value.js'

const SLOT_ICON = <Atom />

const COMPONENT_ICON = <Component />

/** The icon a structure tree node shows: the slot icon, else its schema's `treeIcon` or the component icon. */
export function nodeIconOf(
  registry: SchemaRegistry,
  kind: 'component' | 'slot',
  type: string,
): ReactNode {
  if (kind === 'slot') return SLOT_ICON
  return ownValue(registry, type)?.treeIcon ?? COMPONENT_ICON
}
