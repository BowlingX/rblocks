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

/** The words too long for one line, each with whether it broke and stayed in its box. */
const longWordsIn = (root: Element) =>
  [...root.querySelectorAll('p')]
    .filter(({ textContent }) => textContent === LONG_WORD)
    .map((text) => {
      const range = document.createRange()
      range.selectNodeContents(text)
      const lines = new Set([...range.getClientRects()].map(({ top }) => top))
      const { right } = text.getBoundingClientRect()
      return {
        isBroken: lines.size > 1,
        isInside: range.getBoundingClientRect().right <= right + 1,
      }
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
    const broken = { isBroken: true, isInside: true }
    for (const root of [edited, screen.getByTestId('published')]) {
      expect(longWordsIn(root)).toEqual([broken, broken, broken])
    }
  },
})
