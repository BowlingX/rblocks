import { expect, it } from 'vitest'

import {
  createQuoteDocument,
  demoSchemas,
} from '#__fixtures__/demo-document.js'
import { labelOf } from '#render'

import { describeComponentForm } from './component-form.js'
import { describeForm } from './target-form.js'

it('describes a component type in English without a document, as inspector.describe does a node of it', async () => {
  const { doc, ids } = createQuoteDocument()
  const english = { locale: 'en', resolve: () => null, label: labelOf }
  const node = await describeForm(
    { doc },
    { kind: 'node', nodeId: ids.quote },
    english,
  )
  const { value: _, ...form } = node!
  expect(await describeComponentForm(demoSchemas, 'quote')).toEqual(form)
  expect(form).toMatchObject({ type: 'quote', title: 'Quote' })
})

it('labels in the language asked for', async () => {
  const named = {
    locale: 'x-named',
    resolve: () => null,
    label: async () => 'named',
  }
  const form = await describeComponentForm(demoSchemas, 'quote', named)
  expect(form?.uiSchema).toMatchObject({
    align: { 'ui:enumNames': ['named', 'named'] },
  })
})

it('has no form for a type the registry does not hold', async () => {
  expect(await describeComponentForm(demoSchemas, 'missing')).toBeNull()
  expect(await describeComponentForm(demoSchemas, 'constructor')).toBeNull()
})
