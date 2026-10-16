import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { renderRichTextJsonToReact } from './render-to-react.js'

const doc = (...content: unknown[]) => ({ type: 'doc', content })
const text = (value: string) => ({ type: 'text', text: value })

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
