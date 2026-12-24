import { getFormSnapshot } from '@rblocks/core/internal/cms/renderer/props-cache.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  createLinesDocument,
  createQuoteDocument,
  firstText,
} from '#__fixtures__/demo-document.js'

import {
  onSettledEdits,
  previewedFormSnapshot,
  richTextPreview,
  withoutPreviews,
  withPreviewsOf,
} from './richtext-preview.js'

type Content = Y.XmlElement | Y.XmlText | string

function node(name: string, ...content: Content[]) {
  const element = new Y.XmlElement(name)
  element.insert(
    0,
    content.map((child) =>
      typeof child === 'string' ? new Y.XmlText(child) : child,
    ),
  )
  return element
}

function fragmentOf(...blocks: (Y.XmlElement | Y.XmlText)[]) {
  const fragment = new Y.Doc().getXmlFragment('field')
  fragment.insert(0, blocks)
  return fragment
}

describe('richTextPreview', () => {
  it('joins the runs and inline nodes of a block, a node without content as a space', () => {
    const runs = new Y.XmlText('Plain bold and')
    runs.format(6, 4, { bold: {} })
    const fragment = fragmentOf(
      node(
        'paragraph',
        runs,
        node('mention'),
        node('annotation', 'noted'),
        node('hardBreak'),
        'after the break',
      ),
    )
    expect(richTextPreview(fragment)).toBe(
      'Plain bold and noted after the break',
    )
  })

  it('reads the blocks nested in lists and skips blocks without text', () => {
    const fragment = fragmentOf(
      node('asset'),
      node('paragraph'),
      node('paragraph', '   '),
      node(
        'bulletList',
        node('listItem', node('paragraph', 'One')),
        node('listItem', node('paragraph', 'Two'), node('asset')),
      ),
      node('heading', node('hardBreak'), 'Three'),
    )
    expect(richTextPreview(fragment)).toBe('One\nTwo\nThree')
  })

  it('collapses the whitespace of a block into single spaces', () => {
    const fragment = fragmentOf(
      node('paragraph', 'Hello ', node('hardBreak'), ' world'),
      node('codeBlock', 'a\n\n  b'),
    )
    expect(richTextPreview(fragment)).toBe('Hello world\na b')
  })

  it('reads text right below the field', () => {
    expect(richTextPreview(fragmentOf(new Y.XmlText('Bare')))).toBe('Bare')
  })

  it('skips what a text holds besides its characters', () => {
    const text = new Y.XmlText('Before')
    text.insertEmbed(6, { image: 'a.png' })
    text.insert(7, 'after')
    expect(richTextPreview(fragmentOf(node('paragraph', text)))).toBe(
      'Beforeafter',
    )
  })

  it('cuts at the limit with an ellipsis and leaves what fits whole', () => {
    const fragment = fragmentOf(
      node('paragraph', 'Twelve chars'),
      node('paragraph', 'and then some more'),
    )
    expect(richTextPreview(fragment, 31)).toBe(
      'Twelve chars\nand then some more',
    )
    expect(richTextPreview(fragment, 30)).toBe(
      'Twelve chars\nand then some mor…',
    )
    expect(richTextPreview(fragment, 13)).toBe('Twelve chars…')
    expect(richTextPreview(fragment, 12)).toBe('Twelve chars…')
    expect(
      richTextPreview(fragmentOf(node('paragraph', 'Twelve chars')), 12),
    ).toBe('Twelve chars')
  })

  it('cuts between whole characters', () => {
    const family = '👨‍👩‍👧'
    const fragment = fragmentOf(node('paragraph', `ab${family}${family}`))
    expect(richTextPreview(fragment, 4)).toBe('ab…')
    expect(richTextPreview(fragment, 2 + family.length)).toBe(`ab${family}…`)
  })

  it('stops reading at the block that passes the limit', () => {
    const blocks = Array.from({ length: 20 }, (_, index) =>
      node('paragraph', `Paragraph ${index} of twenty`),
    )
    const fragment = fragmentOf(...blocks)
    const read = vi.spyOn(Y.XmlText.prototype, 'toDelta')
    try {
      expect(richTextPreview(fragment, 40)).toBe(
        'Paragraph 0 of twenty\nParagraph 1 of twe…',
      )
      expect(read).toHaveBeenCalledTimes(2)
    } finally {
      read.mockRestore()
    }
  })
})

describe('previewedFormSnapshot', () => {
  it('gives each richtext marker the start of its text', () => {
    const { doc, ids } = createQuoteDocument()
    expect(previewedFormSnapshot(doc.getNodeProps(ids.quote))).toEqual({
      heading: { type: 'doc', $rt: true, text: 'Quoted heading' },
      body: {
        type: 'doc',
        $rt: true,
        text: 'Hello brave world\nSecond paragraph',
      },
      note: { type: 'doc', $rt: true, text: '' },
      align: 'start',
      author: 'Ada',
    })
    expect(previewedFormSnapshot({})).toBeUndefined()
  })

  it('reads the markers of list items with their ids', () => {
    const { doc, ids } = createLinesDocument()
    expect(previewedFormSnapshot(doc.getNodeProps(ids.lines))).toEqual({
      items: [
        {
          __id: expect.any(String),
          body: { type: 'doc', $rt: true, text: 'Alpha' },
        },
        {
          __id: expect.any(String),
          body: { type: 'doc', $rt: true, text: 'Bravo' },
        },
      ],
    })
  })

  it('reads a marker again only once its fragment changed', () => {
    const { doc, ids } = createQuoteDocument()
    const read = () => previewedFormSnapshot(doc.getNodeProps(ids.quote))!
    const first = read()
    expect(read()).toBe(first)

    doc.updateNode(ids.quote, { author: 'Grace' })
    const renamed = read()
    expect(renamed).not.toBe(first)
    expect(renamed['body']).toBe(first['body'])

    firstText(doc, ids.quote, 'body').insert(0, 'Oh, ')
    const typed = read()
    expect(typed['body']).toEqual({
      type: 'doc',
      $rt: true,
      text: 'Oh, Hello brave world\nSecond paragraph',
    })
    expect(typed['heading']).toBe(first['heading'])
  })

  it("leaves the web form's snapshot without text", () => {
    const { doc, ids } = createQuoteDocument()
    const props = doc.getNodeProps(ids.quote)
    previewedFormSnapshot(props)
    expect(getFormSnapshot(props)).toMatchObject({
      heading: { type: 'doc', $rt: true },
      body: { type: 'doc', $rt: true },
    })
    expect(getFormSnapshot(props)?.['body']).not.toHaveProperty('text')
    firstText(doc, ids.quote, 'body').insert(0, 'Oh, ')
    previewedFormSnapshot(props)
    expect(getFormSnapshot(props)?.['body']).not.toHaveProperty('text')
  })
})

describe('withoutPreviews', () => {
  it('bares the markers at any depth and leaves the rest', () => {
    const value = {
      body: { type: 'doc', $rt: true, text: 'Alpha' },
      items: [{ __id: 'a', body: { type: 'doc', $rt: true, text: '' } }],
      notes: [{ type: 'doc', $rt: true, text: 'Note' }, null, 3],
      doc: { type: 'doc', text: 'Kept' },
    }
    expect(withoutPreviews(value)).toEqual({
      body: { type: 'doc', $rt: true },
      items: [{ __id: 'a', body: { type: 'doc', $rt: true } }],
      notes: [{ type: 'doc', $rt: true }, null, 3],
      doc: { type: 'doc', text: 'Kept' },
    })
  })
})

describe('withPreviewsOf', () => {
  const bare = { type: 'doc', $rt: true }
  const marker = (text: string) => ({ ...bare, text })

  it('takes the markers of the same fields, items by id and then by place', () => {
    const live = {
      body: marker('Body'),
      items: [
        { __id: 'a', body: marker('Alpha') },
        { __id: 'b', body: marker('Bravo') },
      ],
      notes: [marker('First'), marker('Second')],
      author: 'Ada',
    }
    const held = {
      body: bare,
      items: [
        { __id: 'b', body: bare },
        { __id: 'new', body: bare },
        { __id: 'a', body: bare },
      ],
      notes: [bare, bare, bare],
      author: 'A',
    }
    expect(withPreviewsOf(held, live)).toEqual({
      body: marker('Body'),
      items: [
        { __id: 'b', body: marker('Bravo') },
        { __id: 'new', body: bare },
        { __id: 'a', body: marker('Alpha') },
      ],
      notes: [marker('First'), marker('Second'), bare],
      author: 'A',
    })
  })

  it('leaves markers alone where the live value has other shapes', () => {
    const held = { body: bare, items: [{ body: bare }], group: { body: bare } }
    expect(withPreviewsOf(held, { body: 'text', items: null })).toEqual(held)
  })
})

describe('onSettledEdits', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  function watched() {
    vi.useFakeTimers()
    const { doc, ids } = createQuoteDocument()
    const other = doc.addNode('root', 'banner', { text: 'Other' })
    const settled = vi.fn()
    const stop = onSettledEdits(
      doc.ydoc,
      () => doc.getNodeProps(ids.quote),
      settled,
    )
    return { doc, id: ids.quote, other, settled, stop }
  }

  it('waits for typing inside a richtext field to pause', () => {
    const { doc, id, settled } = watched()
    firstText(doc, id, 'body').insert(0, 'O')
    vi.advanceTimersByTime(249)
    expect(settled).not.toHaveBeenCalled()
    firstText(doc, id, 'body').insert(1, 'h')
    vi.advanceTimersByTime(249)
    expect(settled).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(settled).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1000)
    expect(settled).toHaveBeenCalledTimes(1)
  })

  it('settles a second into typing that never pauses', () => {
    const { doc, id, settled } = watched()
    for (let typed = 0; typed < 5; typed += 1) {
      firstText(doc, id, 'body').insert(0, 'x')
      vi.advanceTimersByTime(200)
    }
    expect(settled).not.toHaveBeenCalled()
    firstText(doc, id, 'body').insert(0, 'x')
    vi.advanceTimersByTime(0)
    expect(settled).toHaveBeenCalledTimes(1)
  })

  it('hears only the edits inside the richtext fields of its own node, until stopped', () => {
    const { doc, id, other, settled, stop } = watched()
    doc.updateNode(other, { text: 'Changed' })
    doc.updateNode(id, { author: 'Grace' })
    vi.advanceTimersByTime(1000)
    expect(settled).not.toHaveBeenCalled()

    firstText(doc, id, 'body').insert(0, 'Oh, ')
    stop()
    firstText(doc, id, 'body').insert(0, 'Well, ')
    vi.advanceTimersByTime(1000)
    expect(settled).not.toHaveBeenCalled()
  })

  it('hears a block added to a field', () => {
    const { doc, id, settled } = watched()
    doc.getRichTextFragment(id, 'note')!.insert(0, [node('paragraph', 'New')])
    vi.advanceTimersByTime(250)
    expect(settled).toHaveBeenCalledTimes(1)
  })

  it('ignores edits once its node is gone', () => {
    const { doc, id, settled } = watched()
    doc.deleteNode(id)
    vi.advanceTimersByTime(1000)
    expect(settled).not.toHaveBeenCalled()
  })
})
