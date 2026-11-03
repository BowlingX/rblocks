import { createElement } from 'react'

import { expect, it } from 'vitest'

import { labelOf } from '#render'

import { uiSchemaJson } from './ui-schema-json.js'

it('keeps JSON, labels React nodes and drops what JSON cannot hold', async () => {
  expect(
    await uiSchemaJson(
      {
        'ui:title': createElement('b', null, 'Title'),
        'ui:widget': () => null,
        'ui:enumNames': ['One', undefined, Number.NaN],
        'ui:options': { rows: 3, inline: true, empty: null, at: new Date(0) },
      },
      labelOf,
    ),
  ).toEqual({
    'ui:title': 'Title',
    'ui:enumNames': ['One', null, null],
    'ui:options': { rows: 3, inline: true, empty: null },
  })
})
