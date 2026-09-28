import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { testRegistry } from '#cms/__tests__/fixtures.js'
import { createPageDocument } from '#cms/document.js'

import {
  firstChildOf,
  isSelectableNode,
  parentNodeOf,
  selectionAfterRemoval,
  siblingOf,
} from './node-relations.js'

function columnsWithTexts() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: testRegistry })
  const columns = doc.addNode('root', 'twoColumns', { gap: 'medium' })
  const right = doc.addNode(`${columns}:right`, 'text', { content: 'R' })
  const second = doc.addNode(`${columns}:right`, 'text', { content: 'R2' })
  return { doc, columns, right, second }
}

describe('node relations', () => {
  it('walks siblings within one slot', () => {
    const { doc, right, second } = columnsWithTexts()
    expect(siblingOf(doc, right, 1)).toBe(second)
    expect(siblingOf(doc, second, -1)).toBe(right)
    expect(siblingOf(doc, second, 1)).toBeNull()
  })

  it('skips the slot on the way to the parent and back down', () => {
    const { doc, columns, right } = columnsWithTexts()
    expect(parentNodeOf(doc, right)).toBe(columns)
    expect(parentNodeOf(doc, columns)).toBeNull()
    expect(firstChildOf(doc, columns)).toBe(right)
  })

  it('selects the next sibling, then the previous one, then the parent after a removal', () => {
    const { doc, columns, right, second } = columnsWithTexts()
    expect(selectionAfterRemoval(doc, right)).toBe(second)
    expect(selectionAfterRemoval(doc, second)).toBe(right)
    doc.deleteNode(second)
    expect(selectionAfterRemoval(doc, right)).toBe(columns)
  })

  it('treats slots and the root as structural', () => {
    const { doc, columns } = columnsWithTexts()
    expect(isSelectableNode(doc, columns)).toBe(true)
    expect(isSelectableNode(doc, `${columns}:left`)).toBe(false)
    expect(isSelectableNode(doc, 'root')).toBe(false)
  })
})
