import { generateHTML } from '@tiptap/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { renderRichTextJsonToReact } from '#cms/richtext.jsx'
import { buildExtensions } from '#tiptap/extensions/extensions.js'

describe('static renderer + TextAlign extension', () => {
  it('renders a paragraph with textAlign attribute as inline style, not as DOM prop', () => {
    const json = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: 'center' },
          content: [{ type: 'text', text: 'centered' }],
        },
      ],
    }
    const html = renderToStaticMarkup(renderRichTextJsonToReact(json))
    expect(html).toMatchSnapshot()
  })

  it('renders a heading with textAlign attribute as inline style', () => {
    const json = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2, textAlign: 'right' },
          content: [{ type: 'text', text: 'right-aligned' }],
        },
      ],
    }
    const html = renderToStaticMarkup(renderRichTextJsonToReact(json))
    expect(html).toMatchSnapshot()
  })

  it('omits style attribute entirely when textAlign is null/default', () => {
    const json = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: null },
          content: [{ type: 'text', text: 'plain' }],
        },
      ],
    }
    const html = renderToStaticMarkup(renderRichTextJsonToReact(json))
    expect(html).toMatchSnapshot()
  })

  it('renders no style for a stored textAlign that is not an alignment, statically or in the editor', () => {
    const json = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: 'left;position:fixed;inset:0' },
          content: [{ type: 'text', text: 'x' }],
        },
      ],
    }
    expect(renderToStaticMarkup(renderRichTextJsonToReact(json))).not.toContain(
      'style',
    )
    expect(generateHTML(json, buildExtensions())).not.toContain('style')
  })
})
