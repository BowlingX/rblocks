import { describe, expect, it } from 'vitest'

import type { JsonValue } from '#protocol'

import {
  createLinesDocument,
  createNotesDocument,
  createQuoteDocument,
} from '#__fixtures__/demo-document.js'

import { nodeValue } from './node-form.js'
import { createNodeWriter } from './node-writer.js'

function quote() {
  const { doc, ids } = createQuoteDocument()
  const value = () => nodeValue(doc, ids.quote)
  return { doc, nodeId: ids.quote, value, writer: createNodeWriter(doc) }
}

function notes() {
  const { doc, ids } = createNotesDocument()
  const value = () => nodeValue(doc, ids.notes)
  return { doc, nodeId: ids.notes, value, writer: createNodeWriter(doc) }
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

  it('leaves a richtext field alone whose placeholder comes back, whatever text it carries', () => {
    const { doc, nodeId, value, writer } = quote()
    const stale = {
      ...value(),
      body: { type: 'doc', $rt: true, text: 'An older preview' },
      author: 'Grace',
    }
    expect(writer.update({ nodeId, value: stale, path: null, seq: 1 })).toEqual(
      { issues: [], pending: false },
    )
    expect(value()).toMatchObject({
      body: {
        type: 'doc',
        $rt: true,
        text: 'Hello brave world\nSecond paragraph',
      },
      author: 'Grace',
    })
    expect(doc.getRichTextFragment(nodeId, 'body')).toHaveLength(2)
  })

  it('keeps the richtext items of a list that comes back with their text', () => {
    const { nodeId, value, writer } = notes()
    writer.update({
      nodeId,
      value: { ...value(), title: 'Renamed' },
      path: null,
      seq: 1,
    })
    expect(value()).toMatchObject({
      notes: [{ text: 'First note' }, { text: 'Second note' }],
      title: 'Renamed',
    })
  })

  it('writes nothing for a value that comes back as it was sent', () => {
    const { doc, nodeId, value, writer } = notes()
    let updates = 0
    doc.ydoc.on('update', () => {
      updates += 1
    })
    writer.update({ nodeId, value: value(), path: null, seq: 1 })
    expect(updates).toBe(0)
  })

  it('keeps the order another editor gave a list the held-back form left alone', () => {
    const { doc, nodeId, value, writer } = notes()
    const sent = value()
    expect(
      writer.update({
        nodeId,
        value: { ...sent, title: 'A' },
        path: null,
        seq: 1,
      }),
    ).toMatchObject({ pending: true })
    createNodeWriter(doc).update({
      nodeId,
      value: { ...sent, items: (sent['items'] as JsonValue[]).toReversed() },
      path: ['items'],
      seq: 1,
    })
    writer.update({
      nodeId,
      value: { ...sent, title: 'Grace' },
      path: null,
      seq: 2,
    })
    expect(value()).toMatchObject({
      items: [{ body: { text: 'Bravo' } }, { body: { text: 'Alpha' } }],
      title: 'Grace',
    })
  })

  it('holds a form back without the text its placeholders came with', () => {
    const { nodeId, value, writer } = quote()
    writer.update({
      nodeId,
      value: { ...value(), author: 'A' },
      path: ['author'],
      seq: 1,
    })
    expect(writer.pendingOf(nodeId)).toMatchObject({
      author: 'A',
      body: { type: 'doc', $rt: true },
    })
    expect(writer.pendingOf(nodeId)?.['body']).not.toHaveProperty('text')
  })

  it('copies the text of a list item that comes back twice', () => {
    const { doc, ids } = createLinesDocument()
    const writer = createNodeWriter(doc)
    const { items } = nodeValue(doc, ids.lines) as {
      items: Record<string, JsonValue>[]
    }
    writer.update({
      nodeId: ids.lines,
      value: { items: [items[0]!, items[0]!, items[1]!] },
      path: ['items'],
      seq: 1,
    })
    expect(nodeValue(doc, ids.lines)).toMatchObject({
      items: [
        { body: { text: 'Alpha' } },
        { body: { text: 'Alpha' } },
        { body: { text: 'Bravo' } },
      ],
    })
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
    expect(writer.pendingOf(nodeId)).toMatchObject({ author: 'A' })
    writer.clear()
    expect(writer.pendingOf(nodeId)).toBeNull()
    stop()
    writer.update({ nodeId, value: value(), path: null, seq: 8 })
    expect(heard).toEqual(['write'])
  })
})
