import { generateHTML } from '@tiptap/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'

import { renderRichTextJsonToReact } from '#cms/richtext.jsx'
import { buildExtensions } from '#tiptap/extensions/extensions.js'

const codeBlock = (language: string) => ({
  type: 'doc',
  content: [
    {
      type: 'codeBlock',
      attrs: { language },
      content: [{ type: 'text', text: 'x' }],
    },
  ],
})

it('renders a language class only for a plain identifier, statically and in the editor', () => {
  const injected = codeBlock('x fixed inset-0')
  expect(
    renderToStaticMarkup(renderRichTextJsonToReact(injected)),
  ).not.toContain('fixed')
  expect(generateHTML(injected, buildExtensions())).not.toContain('fixed')
  expect(generateHTML(codeBlock('ts'), buildExtensions())).toContain(
    'language-ts',
  )
})
