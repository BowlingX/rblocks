import { isValidElement } from 'react'

import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import * as z from 'zod'

import { field } from '#schema'

import { processPropsForRender } from './process-props.js'
import { renderStaticRichText } from './schema-meta.js'

it('renders nothing for a rich-text value whose root is not a document', () => {
  const schema = field.object({ text: field.richtext(), label: field.string() })
  const props = {
    text: { type: 'paragraph', content: [{ type: 'text', text: 'raw' }] },
    label: 'kept',
  }
  expect(
    processPropsForRender(props, schema, '', renderStaticRichText),
  ).toEqual({ text: null, label: 'kept' })
})

it('reads a union prop through the branch its discriminator names', () => {
  const schema = field.object({
    body: field.discriminatedUnion('kind', [
      field.object({ kind: z.literal('rich'), content: field.richtext() }),
      field.object({
        kind: z.literal('plain'),
        content: field.object({ text: field.string() }),
      }),
    ]),
  })
  const plain = { body: { kind: 'plain', content: { text: 'a' } } }
  const rich = { body: { kind: 'rich', content: { type: 'paragraph' } } }

  expect(
    processPropsForRender(plain, schema, '', renderStaticRichText),
  ).toEqual(plain)
  expect(processPropsForRender(rich, schema, '', renderStaticRichText)).toEqual(
    { body: { kind: 'rich', content: null } },
  )
})

it('renders each document of a rich-text list and nothing for an invalid one', () => {
  const schema = field.object({ notes: field.array(field.richtext()) })
  const doc = {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }],
  }
  const { notes } = processPropsForRender(
    { notes: [doc, { type: 'paragraph' }] },
    schema,
    '',
    renderStaticRichText,
  ) as { notes: unknown[] }

  expect(isValidElement(notes[0])).toBe(true)
  expect(notes[1]).toBeNull()
})

it('renders the stored links of a field without the link feature as their text', () => {
  const linked = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Visit',
            marks: [
              {
                type: 'link',
                attrs: { kind: 'external', href: 'https://example.com' },
              },
            ],
          },
        ],
      },
    ],
  }
  const html = renderToStaticMarkup(
    renderStaticRichText(
      linked,
      'body',
      field.richtext({ features: ['bold', 'italic'] }),
    ),
  )
  expect(html).not.toContain('<a')
  expect(html).toContain('Visit')
})
