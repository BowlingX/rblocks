import { describe, expect, it, vi } from 'vitest'

import {
  createDemoDocument,
  createQuoteDocument,
  firstText,
} from '#__fixtures__/demo-document.js'
import { labelOf } from '#render'

import type { FormLanguage } from './component-form.js'

import {
  describeNode,
  nodeValue,
  nodeValueReader,
  validateNode,
} from './node-form.js'

function language(locale: string): FormLanguage {
  return { locale, resolve: () => null, label: vi.fn(labelOf) }
}

describe('describeNode', () => {
  it('describes the form of a component with its props as JSON', async () => {
    const { doc, ids } = createQuoteDocument()
    const form = await describeNode(doc, ids.quote, language('en'))
    expect(form).toMatchObject({
      type: 'quote',
      title: 'Quote',
      jsonSchema: {
        type: 'object',
        properties: { author: { type: 'string', minLength: 2 } },
      },
      uiSchema: {
        heading: { 'ui:field': 'RichTextField' },
        align: {
          'ui:enumNames': [
            { svg: expect.stringContaining('lucide-align-left') },
            { svg: expect.stringContaining('lucide-align-center') },
          ],
        },
      },
      value: {
        heading: { type: 'doc', $rt: true, text: 'Quoted heading' },
        body: {
          type: 'doc',
          $rt: true,
          text: 'Hello brave world\nSecond paragraph',
        },
        note: { type: 'doc', $rt: true, text: '' },
        align: 'start',
        author: 'Ada',
      },
    })
  })

  it('labels the UI schema once per language', async () => {
    const { doc, ids } = createQuoteDocument()
    const first = language('x-first')
    await describeNode(doc, ids.quote, first)
    await describeNode(doc, ids.quote, first)
    expect(first.label).toHaveBeenCalledTimes(2)
    const second = language('x-second')
    await describeNode(doc, ids.quote, second)
    expect(second.label).toHaveBeenCalledTimes(2)
  })

  it('has no form for slots and refuses nodes that do not exist', async () => {
    const { doc, ids } = createDemoDocument()
    expect(await describeNode(doc, ids.slot, language('en'))).toBeNull()
    await expect(
      describeNode(doc, 'missing', language('en')),
    ).rejects.toMatchObject({ code: 'not_found' })
  })
})

describe('nodeValue', () => {
  it('reads the props of a node as JSON', () => {
    const { doc, ids } = createDemoDocument()
    expect(nodeValue(doc, ids.first)).toEqual({ label: 'First card' })
    expect(nodeValue(doc, 'missing')).toEqual({})
  })
})

describe('nodeValueReader', () => {
  it('reads the props again once they or the text of a richtext field changed', () => {
    const { doc, ids } = createQuoteDocument()
    const read = nodeValueReader(doc, ids.quote)
    const first = read()
    expect(first).toEqual(nodeValue(doc, ids.quote))
    expect(read()).toBe(first)

    firstText(doc, ids.quote, 'heading').insert(0, 'Mis')
    expect(read()).toMatchObject({ heading: { text: 'MisQuoted heading' } })
  })
})

describe('validateNode', () => {
  it('lists what the schema refuses', () => {
    const { doc, ids } = createQuoteDocument()
    const value = nodeValue(doc, ids.quote)
    expect(validateNode(doc, ids.quote, value)).toEqual([])
    expect(validateNode(doc, ids.quote, { ...value, author: 'A' })).toEqual([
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
