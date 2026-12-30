import type { JSONContent } from '@tiptap/core'

import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { buildExtensions } from '#tiptap/extensions'

import { renderRichTextJsonToReact } from './render-to-react.js'

const doc = (...content: unknown[]) => ({ type: 'doc', content })
const text = (value: string) => ({ type: 'text', text: value })

it('nests marks the way the editor does', () => {
  const json = doc({
    type: 'paragraph',
    content: [
      {
        ...text('Docs'),
        marks: [
          { type: 'bold' },
          {
            type: 'link',
            attrs: { kind: 'external', href: 'https://example.com' },
          },
        ],
      },
    ],
  })
  using editor = new DisposableEditor({
    extensions: buildExtensions(),
    content: json as JSONContent,
  })
  const outer = (html: string) =>
    html.indexOf('<a') < html.indexOf('<strong') ? 'a' : 'strong'
  const rendered = renderToStaticMarkup(renderRichTextJsonToReact(json))

  expect(outer(rendered)).toBe('a')
  expect(outer(editor.view.dom.innerHTML)).toBe('a')
})

it('renders the children of a node type the schema does not know', () => {
  const json = doc({ type: 'callout', content: [text('Kept')] })
  expect(renderToStaticMarkup(renderRichTextJsonToReact(json))).toContain(
    'Kept',
  )
})

it('renders nothing for content the schema cannot load', () => {
  const json = doc({ type: 'paragraph', content: [{ type: 'text' }] })
  expect(() =>
    renderToStaticMarkup(renderRichTextJsonToReact(json)),
  ).not.toThrow()
})

it('renders no plain image node, so content cannot hotlink an external src', () => {
  const json = doc({ type: 'image', attrs: { src: 'https://x.test/p.png' } })
  expect(renderToStaticMarkup(renderRichTextJsonToReact(json))).not.toContain(
    '<img',
  )
})

it('renders a table with its spans, widths, colors and classes', () => {
  const cell = (
    type: string,
    value: string,
    attrs: Record<string, unknown> = {},
  ) => ({
    type,
    attrs,
    content: [{ type: 'paragraph', content: [text(value)] }],
  })
  const json = doc({
    type: 'table',
    content: [
      {
        type: 'tableRow',
        content: [
          cell('tableHeader', 'Houses', { colspan: 2, colwidth: [180, 90] }),
        ],
      },
      {
        type: 'tableRow',
        content: [
          cell('tableCell', 'Loft', {
            background: 'var(--brand)',
          }),
          cell('tableCell', '4', { background: 'red; position: fixed' }),
        ],
      },
    ],
  })
  const html = renderToStaticMarkup(
    renderRichTextJsonToReact(json, undefined, { tableCell: 'cell' }),
  )

  expect(html).toContain('<div class="tableWrapper"><table')
  expect(html).toMatch(/<th[^>]* colspan="2"/iu)
  expect(html).toContain('<table style="table-layout:fixed;width:270px">')
  expect(html).toContain('<col style="width:180px"/>')
  expect(html).toContain('background-color:var(--brand)')
  expect(html).toMatch(/<td[^>]* class="cell"/u)
  expect(html).not.toContain('position')
})
