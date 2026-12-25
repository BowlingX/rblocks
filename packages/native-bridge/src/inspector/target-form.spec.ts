import type * as Y from 'yjs'

import { pm } from '@rblocks/core/internal/tiptap/__fixtures__/pm-builder.js'
import { describe, expect, it, vi } from 'vitest'

import type { FormTarget } from '#protocol'

import {
  createArticleDocument,
  createBlankArticle,
  createDemoDocument,
  createQuoteDocument,
  createSymbolDocument,
  demoDocumentTypes,
  firstText,
  nodeTarget,
} from '#__fixtures__/demo-document.js'
import { labelOf } from '#render'

import type { FormLanguage } from './component-form.js'

import { formValuesOf } from './form-source.js'
import {
  describeForm,
  describeSymbol,
  formValue,
  formValueReader,
  validateForm,
} from './target-form.js'

const PROPERTIES: FormTarget = { kind: 'document' }

function article() {
  return {
    doc: createArticleDocument().doc,
    documentTypes: demoDocumentTypes,
  }
}

function language(locale: string): FormLanguage {
  return { locale, resolve: () => null, label: vi.fn(labelOf) }
}

describe('describeSymbol', () => {
  it('names the symbol a node shows, which has no form', async () => {
    const { doc, ids } = createSymbolDocument()
    const target = nodeTarget(ids.symbolRef)
    const symbolId = doc.getSymbolRefId(ids.symbolRef)!
    expect(await describeForm({ doc }, target, language('en'))).toBeNull()
    expect(describeSymbol({ doc }, target)).toEqual({
      symbolId,
      name: doc.getSymbolName(symbolId) ?? null,
    })
    doc.setNodeName(ids.symbolRef, 'Newsletter')
    expect(describeSymbol({ doc }, target)?.name).toBe('Newsletter')
  })

  it('is null for a component and for the document', () => {
    const { doc, ids } = createQuoteDocument()
    expect(describeSymbol({ doc }, nodeTarget(ids.quote))).toBeNull()
    expect(describeSymbol(article(), PROPERTIES)).toBeNull()
  })
})

describe('describeForm', () => {
  it('describes the form of a component with its props as JSON', async () => {
    const { doc, ids } = createQuoteDocument()
    const form = await describeForm(
      { doc },
      nodeTarget(ids.quote),
      language('en'),
    )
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
    await describeForm({ doc }, nodeTarget(ids.quote), first)
    await describeForm({ doc }, nodeTarget(ids.quote), first)
    expect(first.label).toHaveBeenCalledTimes(2)
    const second = language('x-second')
    await describeForm({ doc }, nodeTarget(ids.quote), second)
    expect(second.label).toHaveBeenCalledTimes(2)
  })

  it("describes the properties of a document's type with their values", async () => {
    expect(
      await describeForm(article(), PROPERTIES, language('en')),
    ).toMatchObject({
      type: 'article',
      title: 'Article',
      jsonSchema: { properties: { title: { minLength: 2 } } },
      value: {
        title: 'Launch',
        sections: [{ body: { $rt: true, text: 'Alpha' } }, expect.anything()],
      },
    })
  })

  it('has no form for a document without a type, or of one the site lacks', async () => {
    const { doc } = article()
    expect(await describeForm({ doc }, PROPERTIES, language('en'))).toBeNull()
    expect(
      await describeForm(
        { doc: createDemoDocument().doc, documentTypes: demoDocumentTypes },
        PROPERTIES,
        language('en'),
      ),
    ).toBeNull()
  })

  it('has no form for slots and refuses nodes that do not exist', async () => {
    const { doc, ids } = createDemoDocument()
    expect(
      await describeForm({ doc }, nodeTarget(ids.slot), language('en')),
    ).toBeNull()
    await expect(
      describeForm({ doc }, nodeTarget('missing'), language('en')),
    ).rejects.toMatchObject({ code: 'not_found' })
  })
})

describe('formValue', () => {
  it('reads the props of a node as JSON', () => {
    const { doc, ids } = createDemoDocument()
    expect(formValue({ doc }, nodeTarget(ids.first))).toEqual({
      label: 'First card',
    })
    expect(formValue({ doc }, nodeTarget('missing'))).toEqual({})
  })

  it("reads a document's properties without creating them", () => {
    const { doc } = createBlankArticle()
    expect(formValue({ doc }, PROPERTIES)).toEqual({})
    expect(doc.getMetaFields()).toBeNull()
  })
})

describe('formValueReader', () => {
  it('reads the props again once they or the text of a richtext field changed', () => {
    const { doc, ids } = createQuoteDocument()
    const read = formValueReader(formValuesOf({ doc }, nodeTarget(ids.quote)))
    const first = read()
    expect(first).toEqual(formValue({ doc }, nodeTarget(ids.quote)))
    expect(read()).toBe(first)

    firstText(doc, ids.quote, 'heading').insert(0, 'Mis')
    expect(read()).toMatchObject({ heading: { text: 'MisQuoted heading' } })
  })
})

describe('formValuesOf', () => {
  it("hears a document's properties change, and its first ones, but no typing inside their richtext", () => {
    const { doc } = createBlankArticle()
    const changed = vi.fn()
    const stop = formValuesOf({ doc }, PROPERTIES).observe(changed)
    doc.getMetaFieldsProxy()['teaser'] = pm.doc(pm.p('Soon'))
    expect(changed).toHaveBeenCalled()
    changed.mockClear()
    const teaser = doc.getMetaFields()!.get('teaser') as Y.XmlFragment
    ;((teaser.get(0) as Y.XmlElement).get(0) as Y.XmlText).insert(0, 'Very ')
    expect(changed).not.toHaveBeenCalled()
    stop()
    doc.getMetaFieldsProxy()['title'] = 'Launch'
    expect(changed).not.toHaveBeenCalled()
  })
})

describe('validateForm', () => {
  it('lists what the schema refuses', () => {
    const { doc, ids } = createQuoteDocument()
    const value = formValue({ doc }, nodeTarget(ids.quote))
    expect(validateForm({ doc }, nodeTarget(ids.quote), value)).toEqual([])
    expect(
      validateForm({ doc }, nodeTarget(ids.quote), { ...value, author: 'A' }),
    ).toEqual([
      expect.objectContaining({ code: 'too_small', path: ['author'] }),
    ])
  })

  it('refuses nodes without a form', () => {
    const { doc, ids } = createDemoDocument()
    expect(() => validateForm({ doc }, nodeTarget(ids.slot), {})).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    )
  })

  it("checks a document's properties", () => {
    const document = article()
    const value = formValue(document, PROPERTIES)
    expect(validateForm(document, PROPERTIES, value)).toEqual([])
    expect(
      validateForm(document, PROPERTIES, { ...value, title: 'L' }),
    ).toEqual([expect.objectContaining({ path: ['title'] })])
  })
})
