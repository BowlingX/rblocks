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
