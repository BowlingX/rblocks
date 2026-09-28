'use client'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useNodeShortcuts } from './use-node-shortcuts.js'

interface NodeShortcutsProps {
  doc: PageDocument<SchemaRegistry>
  /** Ignores the keys, e.g. while a preview overlay covers the canvas. */
  suspended?: boolean
}

/** Keyboard shortcuts that act on the selected node of the edited document. */
export function NodeShortcuts({ doc, suspended = false }: NodeShortcutsProps) {
  useNodeShortcuts(doc, suspended)
  return null
}
