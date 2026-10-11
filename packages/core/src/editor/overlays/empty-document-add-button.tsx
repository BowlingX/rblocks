'use client'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useChildren } from '#cms/renderer/hooks.js'

import { AddComponentButton } from '../sidebar/add-component-popover/index.js'

/** Opens the add-component popover while `doc` has no components. */
export function EmptyDocumentAddButton({
  doc,
}: {
  doc: PageDocument<SchemaRegistry>
}) {
  const isEmpty = useChildren(doc, 'root').length === 0
  return isEmpty && <AddComponentButton variant="ghost" size="sm" />
}
