import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { serializeMetaFields } from '@rblocks/core/cms/static'
import { isIndexSegment } from '@rblocks/core/internal/utils/index-segment.js'
import {
  ITEM_ID_KEY,
  itemIdOf,
  serializeWithFragments,
} from '@rblocks/core/yjs'
import { isPlainObject } from 'es-toolkit'
import { get } from 'es-toolkit/compat'

import type { EditOp } from './ops.js'

import { problems } from './check-context.js'
import { isReferenceMarker } from './reference-targets.js'

const endsAtIndex = (path: string) =>
  isIndexSegment(path.slice(path.lastIndexOf('.') + 1))

function carryIntoList(written: unknown[], parsed: unknown[]) {
  if (written.length !== parsed.length) return
  for (const [index, item] of parsed.entries()) {
    carry(written[index], item, true)
  }
}

function carry(written: unknown, parsed: unknown, isItem: boolean): void {
  if (Array.isArray(written) && Array.isArray(parsed)) {
    carryIntoList(written, parsed)
    return
  }
  if (!isPlainObject(written) || !isPlainObject(parsed)) return
  const id = isItem ? itemIdOf(written) : undefined
  if (id) parsed[ITEM_ID_KEY] = id
  for (const [key, value] of Object.entries(parsed)) {
    carry(written[key], value, false)
  }
}

/**
 * Restores the `__id` a read reports on each list item, which the schema parse stripped, so a written
 * list merges into the same items. A `path` ending at an index makes the value itself an item.
 * A list the parse resized keeps none: its indices no longer line up.
 */
export const carryItemIds = (written: unknown, parsed: unknown, path = '') =>
  carry(written, parsed, endsAtIndex(path))

/** An index write lands on whatever item holds that index now, which a reorder since the read made another one. */
export function movedItemProblems(
  patch: Record<string, unknown>,
  current: unknown,
) {
  return Object.entries(patch).flatMap(([path, value]) => {
    const id = endsAtIndex(path) ? itemIdOf(value) : undefined
    const held = id && itemIdOf(get(current, path))
    return held && held !== id
      ? [
          `"${path}" now holds another item than the one this \`__id\` names: the list changed since it was read. Read the node again.`,
        ]
      : []
  })
}

const itemIds = (value: unknown) =>
  Array.isArray(value)
    ? value
        .filter((item) => isPlainObject(item) && !isReferenceMarker(item))
        .map((item) => itemIdOf(item))
    : []

function isUnkeyedList(value: unknown) {
  const ids = itemIds(value)
  return ids.length > 0 && ids.every((id) => id === undefined)
}

const holdsKeyedItems = (value: unknown) =>
  itemIds(value).some((id) => id !== undefined)

/** A list written without any `__id` replaces every item it held; read before the batch applies. */
export function replacedListNotes(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
) {
  return ops.flatMap((op, index) => {
    if (op.op !== 'set_props' && op.op !== 'set_document_meta') return []
    const paths = Object.keys(op.patch).filter((path) =>
      isUnkeyedList(op.patch[path]),
    )
    const storedAt = (path: string) =>
      op.op === 'set_props'
        ? serializeWithFragments(get(doc.getNodeProps(op.node), path))
        : get(serializeMetaFields(doc), path)
    const replaced = paths.filter((path) => holdsKeyedItems(storedAt(path)))
    return problems(
      index,
      op.op,
      ...replaced.map(
        (path) =>
          `"${path}" was written without \`__id\`s, so every item it held was replaced by a new one. Keep the \`__id\` of each item that stays.`,
      ),
    )
  })
}
