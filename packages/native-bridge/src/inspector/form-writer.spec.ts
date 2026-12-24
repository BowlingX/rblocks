import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { describe, expect, it } from 'vitest'

import type { FormTarget, JsonValue } from '#protocol'

import {
  createBlankArticle,
  createLinesDocument,
  createNotesDocument,
  createQuoteDocument,
  demoDocumentTypes,
  nodeTarget,
} from '#__fixtures__/demo-document.js'

import { createFormWriter } from './form-writer.js'
import { formValue } from './target-form.js'

function writing(doc: PageDocument<SchemaRegistry>, target: FormTarget) {
  const document = { doc, documentTypes: demoDocumentTypes }
  return {
    doc,
    target,
    value: () => formValue(document, target),
    writer: createFormWriter(document),
  }
}

function quote() {
  const { doc, ids } = createQuoteDocument()
  return { nodeId: ids.quote, ...writing(doc, nodeTarget(ids.quote)) }
}

function notes() {
  const { doc, ids } = createNotesDocument()
  return { nodeId: ids.notes, ...writing(doc, nodeTarget(ids.notes)) }
}

describe('createFormWriter', () => {
  it('writes the edited field', () => {
    const { value, writer, target } = quote()
    expect(
      writer.update({
        target,
        value: { ...value(), author: 'Grace' },
        path: ['author'],
        seq: 1,
      }),
    ).toEqual({ issues: [], pending: false })
    expect(value()['author']).toBe('Grace')
  })

  it('holds an invalid value back until a valid one merges the form', () => {
    const { doc, nodeId, value, writer, target } = quote()
    const invalid = { ...value(), author: 'A' }
    expect(
      writer.update({ target, value: invalid, path: ['author'], seq: 2 }),
    ).toMatchObject({
      pending: true,
    })
    expect(value()['author']).toBe('Ada')
    doc.updateNode(nodeId, { align: 'center' })
    expect(
      writer.update({
        target,
        value: { ...invalid, author: 'Al' },
        path: ['author'],
        seq: 3,
      }),
    ).toEqual({ issues: [], pending: false })
    expect(value()).toMatchObject({ author: 'Al', align: 'center' })
  })

  it('writes every changed prop without a path', () => {
    const { value, writer, target } = quote()
    writer.update({
      target,
      value: { ...value(), author: 'Grace', align: 'center' },
      path: null,
      seq: 4,
    })
    expect(value()).toMatchObject({ author: 'Grace', align: 'center' })
  })

  it('leaves a richtext field alone whose placeholder comes back, whatever text it carries', () => {
    const { doc, nodeId, value, writer, target } = quote()
    const stale = {
      ...value(),
      body: { type: 'doc', $rt: true, text: 'An older preview' },
      author: 'Grace',
    }
    expect(writer.update({ target, value: stale, path: null, seq: 1 })).toEqual(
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
    const { value, writer, target } = notes()
    writer.update({
      target,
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
    const { doc, value, writer, target } = notes()
    let updates = 0
    doc.ydoc.on('update', () => {
      updates += 1
    })
    writer.update({ target, value: value(), path: null, seq: 1 })
    expect(updates).toBe(0)
  })

  it('keeps the order another editor gave a list the held-back form left alone', () => {
    const { doc, value, writer, target } = notes()
    const sent = value()
    expect(
      writer.update({
        target,
        value: { ...sent, title: 'A' },
        path: null,
        seq: 1,
      }),
    ).toMatchObject({ pending: true })
    createFormWriter({ doc }).update({
      target,
      value: { ...sent, items: (sent['items'] as JsonValue[]).toReversed() },
      path: ['items'],
      seq: 1,
    })
    writer.update({
      target,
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
    const { value, writer, target } = quote()
    writer.update({
      target,
      value: { ...value(), author: 'A' },
      path: ['author'],
      seq: 1,
    })
    expect(writer.pendingOf(target)).toMatchObject({
      author: 'A',
      body: { type: 'doc', $rt: true },
    })
    expect(writer.pendingOf(target)?.['body']).not.toHaveProperty('text')
  })

  it('copies the text of a list item that comes back twice', () => {
    const { doc, ids } = createLinesDocument()
    const writer = createFormWriter({ doc })
    const { items } = formValue({ doc }, nodeTarget(ids.lines)) as {
      items: Record<string, JsonValue>[]
    }
    writer.update({
      target: nodeTarget(ids.lines),
      value: { items: [items[0]!, items[0]!, items[1]!] },
      path: ['items'],
      seq: 1,
    })
    expect(formValue({ doc }, nodeTarget(ids.lines))).toMatchObject({
      items: [
        { body: { text: 'Alpha' } },
        { body: { text: 'Alpha' } },
        { body: { text: 'Bravo' } },
      ],
    })
  })

  it('undoes edits in a row as one step, as the web form does', () => {
    const { doc, value, writer, target } = quote()
    writer.update({
      target,
      value: { ...value(), author: 'Grace' },
      path: ['author'],
      seq: 5,
    })
    writer.update({
      target,
      value: { ...value(), align: 'center' },
      path: ['align'],
      seq: 6,
    })
    doc.undoManager.undo()
    expect(value()).toMatchObject({ author: 'Ada', align: 'start' })
  })

  it("tells the seq of a form's last update it took, also of one that failed", () => {
    const { value, writer, target } = quote()
    const missing = nodeTarget('missing')
    expect(writer.updateSeq(target)).toBeNull()
    writer.update({ target, value: value(), path: null, seq: 3 })
    expect(writer.updateSeq(target)).toBe(3)
    expect(writer.updateSeq(missing)).toBeNull()
    expect(() =>
      writer.update({
        target: missing,
        value: {},
        path: null,
        seq: 4,
      }),
    ).toThrow(expect.objectContaining({ code: 'not_found' }))
    expect(writer.updateSeq(missing)).toBe(4)
    expect(writer.updateSeq(target)).toBe(3)
  })

  it('tells every write of its form until stopped', () => {
    const { value, writer, target } = quote()
    const heard: string[] = []
    const stop = writer.subscribe(target, () => heard.push('write'))
    writer.subscribe({ kind: 'document' }, () => heard.push('document'))
    writer.update({ target, value: value(), path: null, seq: 7 })
    stop()
    writer.update({ target, value: value(), path: null, seq: 8 })
    expect(heard).toEqual(['write'])
  })

  it('drops what one form holds back and tells it', () => {
    const { target, value, writer } = quote()
    const heard: string[] = []
    writer.update({
      target,
      value: { ...value(), author: 'A' },
      path: ['author'],
      seq: 1,
    })
    writer.subscribe(target, () => heard.push('told'))
    writer.discard({ kind: 'document' })
    expect(heard).toEqual([])
    writer.discard(target)
    expect(heard).toEqual(['told'])
    expect(writer.pendingOf(target)).toBeNull()
    writer.update({
      target,
      value: { ...value(), align: 'center' },
      path: ['align'],
      seq: 2,
    })
    expect(value()).toMatchObject({ author: 'Ada', align: 'center' })
  })

  it("writes a document's properties, its first ones too, as undo steps", () => {
    const { doc } = createBlankArticle()
    const { target, value, writer } = writing(doc, { kind: 'document' })
    expect(value()).toEqual({})
    expect(
      writer.update({
        target,
        value: { title: 'L', sections: [] },
        path: ['title'],
        seq: 1,
      }),
    ).toMatchObject({ pending: true })
    expect(doc.getMetaFields()).toBeNull()
    writer.update({
      target,
      value: { title: 'Launch', sections: [] },
      path: ['title'],
      seq: 2,
    })
    expect(value()).toEqual({ title: 'Launch', sections: [] })
    doc.undoManager.undo()
    expect(value()).toEqual({})
  })
})
