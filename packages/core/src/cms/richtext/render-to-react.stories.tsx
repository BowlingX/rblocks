'use client'

import type { CSSProperties } from 'react'

import { EditorContent } from '@tiptap/react'
import { createPortal } from 'react-dom'
import { expect, screen, waitFor } from 'storybook/test'

import type { RichTextTablesMeta } from '#schema'

import preview from '#.storybook/preview'
import { useTestEditor } from '#tiptap/__fixtures__/use-test-editor.js'

import { renderRichTextJsonToReact } from './render-to-react.js'

const LONG_WORD = 'Donaudampfschifffahrtsgesellschaft'.repeat(2)

const LONG_WORDS = `
  <p>${LONG_WORD}</p>
  <ul><li><p>${LONG_WORD}</p></li></ul>
  <table>
    <tr><th><p>Word</p></th><th><p>Language</p></th></tr>
    <tr><td><p>${LONG_WORD}</p></td><td><p>German</p></td></tr>
  </table>
`

const TABLES: RichTextTablesMeta = {}

const page: CSSProperties = { width: 300, margin: '0 32px 32px' }

/** The published text stands outside the app's theme, as on a site. */
function EditedAndPublished({ html }: { html: string }) {
  const editor = useTestEditor({ initialHtml: html, tables: TABLES })
  return (
    <>
      <div style={page}>
        <EditorContent editor={editor} />
      </div>
      {editor &&
        createPortal(
          <div data-testid="published" style={page}>
            {renderRichTextJsonToReact(editor.getJSON())}
          </div>,
          document.body,
        )}
    </>
  )
}

/** The editor above what a page publishes. */
const meta = preview.meta({
  title: 'CMS/Published Rich Text',
  component: EditedAndPublished,
})

const linesOf = (root: Element) =>
  [...root.querySelectorAll('p')].map((text) => {
    const range = document.createRange()
    range.selectNodeContents(text)
    return new Set([...range.getClientRects()].map(({ top }) => top)).size
  })

/** A word too long for its line or cell breaks in both. */
export const LongWords = meta.story({
  args: { html: LONG_WORDS },
  play: async ({ canvasElement }) => {
    const edited = await waitFor(() => {
      const editor = canvasElement.querySelector('.ProseMirror')
      expect(editor?.querySelector('table')).toBeTruthy()
      return editor!
    })
    const lines = linesOf(screen.getByTestId('published'))
    expect(lines[0]).toBeGreaterThan(1)
    expect(lines).toEqual(linesOf(edited))
  },
})
