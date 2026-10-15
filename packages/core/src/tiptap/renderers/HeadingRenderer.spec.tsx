import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { renderRichTextJsonToReact } from '#cms/richtext.jsx'

it('renders a heading with a malformed stored level as h1', () => {
  const json = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: '1 ' },
        content: [{ type: 'text', text: 'Title' }],
      },
    ],
  }
  expect(renderToStaticMarkup(renderRichTextJsonToReact(json))).toContain(
    '<h1>Title</h1>',
  )
})
