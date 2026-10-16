import * as Y from 'yjs'

import { isListContainer, listItems, listOrder } from './list.js'

const REPAIR_ORIGIN = Symbol('list-repair')
const watchedDocs = new WeakSet<Y.Doc>()

interface OrderEntry {
  key: string
  index: number
  client: number
  clock: number
}

function* orderEntries(order: Y.Array<string>): Generator<OrderEntry> {
  let index = 0
  for (let item = order._start; item; item = item.right) {
    if (item.deleted || !item.countable) continue
    const { client, clock } = item.id
    for (const [offset, key] of (
      item.content.getContent() as string[]
    ).entries()) {
      yield { key, index: index++, client, clock: clock + offset }
    }
  }
}

const precedes = (a: OrderEntry, b: OrderEntry) =>
  a.client === b.client ? a.clock < b.clock : a.client < b.client

function surplusIndexes(order: Y.Array<string>, items: Y.Map<unknown>) {
  const kept = new Map<string, OrderEntry>()
  const surplus: number[] = []
  for (const entry of orderEntries(order)) {
    const other = kept.get(entry.key)
    if (!items.has(entry.key)) {
      surplus.push(entry.index)
      continue
    }
    const [keep, drop] =
      other && precedes(other, entry) ? [other, entry] : [entry, other]
    kept.set(entry.key, keep)
    if (drop) surplus.push(drop.index)
  }
  return surplus.toSorted((a, b) => b - a)
}

/** Lists whose order changed or that lost an item, the only changes that leave surplus entries. */
function changedLists(transaction: Y.Transaction) {
  const lists = new Set<Y.Map<unknown>>()
  for (const [type, keys] of transaction.changed) {
    const { parent } = type
    if (!isListContainer(parent)) continue
    const items = listItems(parent)
    const lostItem =
      type instanceof Y.Map &&
      type === items &&
      [...keys].some((key) => key !== null && !items.has(key))
    if (type === listOrder(parent) || lostItem) lists.add(parent)
  }
  return lists
}

/**
 * Concurrent moves of one item each re-insert its key, and an item removed while another peer
 * moved it leaves its key without a value. Every peer drops the same surplus entries, keeping
 * the copy with the lowest id, which no peer ever drops.
 */
export function repairListsOf(doc: Y.Doc) {
  if (watchedDocs.has(doc)) return
  watchedDocs.add(doc)
  doc.on('afterTransaction', (transaction) => {
    if (transaction.origin === REPAIR_ORIGIN) return
    const repairs = Array.from(changedLists(transaction), (container) => {
      const order = listOrder(container)
      return { order, surplus: surplusIndexes(order, listItems(container)) }
    }).filter(({ surplus }) => surplus.length > 0)
    if (repairs.length === 0) return
    doc.transact(() => {
      for (const { order, surplus } of repairs) {
        for (const index of surplus) order.delete(index, 1)
      }
    }, REPAIR_ORIGIN)
  })
}
