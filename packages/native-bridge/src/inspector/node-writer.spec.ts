import { describe, expect, it } from 'vitest'

import { createQuoteDocument } from '#__fixtures__/demo-document.js'

import { nodeValue } from './node-form.js'
import { createNodeWriter } from './node-writer.js'

function quote() {
  const { doc, ids } = createQuoteDocument()
  const value = () => nodeValue(doc, ids.quote)
  return { doc, nodeId: ids.quote, value, writer: createNodeWriter(doc) }
}

describe('createNodeWriter', () => {
  it('writes the edited field', () => {
    const { nodeId, value, writer } = quote()
    expect(
      writer.update({
        nodeId,
        value: { ...value(), author: 'Grace' },
        path: ['author'],
        seq: 1,
      }),
    ).toEqual({ issues: [], pending: false })
    expect(value()['author']).toBe('Grace')
  })

  it('holds an invalid value back until a valid one merges the form', () => {
    const { doc, nodeId, value, writer } = quote()
    const invalid = { ...value(), author: 'A' }
    expect(
      writer.update({ nodeId, value: invalid, path: ['author'], seq: 2 }),
    ).toMatchObject({
      pending: true,
    })
    expect(value()['author']).toBe('Ada')
    doc.updateNode(nodeId, { align: 'center' })
    expect(
      writer.update({
        nodeId,
        value: { ...invalid, author: 'Al' },
        path: ['author'],
        seq: 3,
      }),
    ).toEqual({ issues: [], pending: false })
    expect(value()).toMatchObject({ author: 'Al', align: 'center' })
  })

  it('writes every changed prop without a path', () => {
    const { nodeId, value, writer } = quote()
    writer.update({
      nodeId,
      value: { ...value(), author: 'Grace', align: 'center' },
      path: null,
      seq: 4,
    })
    expect(value()).toMatchObject({ author: 'Grace', align: 'center' })
  })

  it('undoes edits in a row as one step, as the web form does', () => {
    const { doc, nodeId, value, writer } = quote()
    writer.update({
      nodeId,
      value: { ...value(), author: 'Grace' },
      path: ['author'],
      seq: 5,
    })
    writer.update({
      nodeId,
      value: { ...value(), align: 'center' },
      path: ['align'],
      seq: 6,
    })
    doc.undoManager.undo()
    expect(value()).toMatchObject({ author: 'Ada', align: 'start' })
  })

  it('tells the seq of the last update it took, also of one that failed', () => {
    const { nodeId, value, writer } = quote()
    expect(writer.updateSeq()).toBeNull()
    writer.update({ nodeId, value: value(), path: null, seq: 3 })
    expect(writer.updateSeq()).toBe(3)
    expect(() =>
      writer.update({ nodeId: 'missing', value: {}, path: null, seq: 4 }),
    ).toThrow(expect.objectContaining({ code: 'not_found' }))
    expect(writer.updateSeq()).toBe(4)
  })

  it('tells what it holds back until cleared, and every write', () => {
    const { nodeId, value, writer } = quote()
    const heard: string[] = []
    const stop = writer.subscribe(() => heard.push('write'))
    const invalid = { ...value(), author: 'A' }
    writer.update({ nodeId, value: invalid, path: ['author'], seq: 7 })
    expect(writer.pendingOf(nodeId)).toEqual(invalid)
    writer.clear()
    expect(writer.pendingOf(nodeId)).toBeNull()
    stop()
    writer.update({ nodeId, value: value(), path: null, seq: 8 })
    expect(heard).toEqual(['write'])
  })
})
