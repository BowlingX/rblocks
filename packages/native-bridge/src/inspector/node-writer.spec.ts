import { describe, expect, it } from 'vitest'

import {
  createDemoDocument,
  createQuoteDocument,
} from '#__fixtures__/demo-document.js'

import { nodeValue } from './node-form.js'
import { createNodeWriter, validateNode } from './node-writer.js'

function quote() {
  const { doc, ids } = createQuoteDocument()
  const value = () => nodeValue(doc, ids.quote)
  return { doc, nodeId: ids.quote, value, writer: createNodeWriter(doc) }
}

describe('validateNode', () => {
  it('lists what the schema refuses', () => {
    const { doc, nodeId, value } = quote()
    expect(validateNode(doc, nodeId, value())).toEqual([])
    expect(validateNode(doc, nodeId, { ...value(), author: 'A' })).toEqual([
      expect.objectContaining({ code: 'too_small', path: ['author'] }),
    ])
  })

  it('refuses nodes without a form', () => {
    const { doc, ids } = createDemoDocument()
    expect(() => validateNode(doc, ids.slot, {})).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    )
  })
})

describe('createNodeWriter', () => {
  it('writes the edited field', () => {
    const { nodeId, value, writer } = quote()
    expect(
      writer.update(nodeId, { ...value(), author: 'Grace' }, ['author']),
    ).toEqual({ issues: [], pending: false })
    expect(value()['author']).toBe('Grace')
  })

  it('holds an invalid value back until a valid one merges the form', () => {
    const { doc, nodeId, value, writer } = quote()
    const invalid = { ...value(), author: 'A' }
    expect(writer.update(nodeId, invalid, ['author'])).toMatchObject({
      pending: true,
    })
    expect(value()['author']).toBe('Ada')
    doc.updateNode(nodeId, { align: 'center' })
    expect(
      writer.update(nodeId, { ...invalid, author: 'Al' }, ['author']),
    ).toEqual({ issues: [], pending: false })
    expect(value()).toMatchObject({ author: 'Al', align: 'center' })
  })

  it('writes every changed prop without a path', () => {
    const { nodeId, value, writer } = quote()
    writer.update(
      nodeId,
      { ...value(), author: 'Grace', align: 'center' },
      null,
    )
    expect(value()).toMatchObject({ author: 'Grace', align: 'center' })
  })

  it('undoes edits in a row as one step, as the web form does', () => {
    const { doc, nodeId, value, writer } = quote()
    writer.update(nodeId, { ...value(), author: 'Grace' }, ['author'])
    writer.update(nodeId, { ...value(), align: 'center' }, ['align'])
    doc.undoManager.undo()
    expect(value()).toMatchObject({ author: 'Ada', align: 'start' })
  })

  it('tells what it holds back until cleared, and every write', () => {
    const { nodeId, value, writer } = quote()
    const heard: string[] = []
    const stop = writer.subscribe(() => heard.push('write'))
    const invalid = { ...value(), author: 'A' }
    writer.update(nodeId, invalid, ['author'])
    expect(writer.pendingOf(nodeId)).toEqual(invalid)
    writer.clear()
    expect(writer.pendingOf(nodeId)).toBeNull()
    stop()
    writer.update(nodeId, value(), null)
    expect(heard).toEqual(['write'])
  })
})
