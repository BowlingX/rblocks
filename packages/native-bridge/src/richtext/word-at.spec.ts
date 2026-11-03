import { pm } from '@rblocks/core/internal/tiptap/__fixtures__/pm-builder.js'
import { buildFieldPmSchema } from '@rblocks/core/tiptap/schema'
import { describe, expect, it } from 'vitest'

import { wordAt } from './word-at.js'

const schema = buildFieldPmSchema({})

function docOf(...texts: string[]) {
  return schema.nodeFromJSON(pm.doc(...texts.map((text) => pm.p(text))))
}

function wordIn(text: string, offset: number) {
  const doc = docOf(text)
  const { from, to } = wordAt(doc, 1 + offset)
  return doc.textBetween(from, to)
}

describe('wordAt', () => {
  it('spans the word around a position', () => {
    expect(wordIn('Hello brave world', 8)).toBe('brave')
    expect(wordIn('Hello brave world', 6)).toBe('brave')
    expect(wordIn('Hello brave world', 17)).toBe('world')
  })

  it('keeps apostrophes, hyphens, digits and letters beyond ASCII', () => {
    expect(wordIn("don't stop", 2)).toBe("don't")
    expect(wordIn('a well-known fact', 4)).toBe('well-known')
    expect(wordIn('Größe 42', 7)).toBe('42')
    expect(wordIn('Größe 42', 2)).toBe('Größe')
  })

  it('collapses between words', () => {
    expect(wordAt(docOf('a  b'), 3)).toEqual({ from: 3, to: 3 })
  })

  it('finds words in later blocks', () => {
    const doc = docOf('First', 'Second line')
    const { from, to } = wordAt(doc, 9)
    expect(doc.textBetween(from, to)).toBe('Second')
  })

  it('keeps a position outside text', () => {
    expect(wordAt(docOf('Hello'), 0)).toEqual({ from: 0, to: 0 })
  })
})
