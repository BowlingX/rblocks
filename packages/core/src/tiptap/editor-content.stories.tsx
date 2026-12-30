'use client'

import type { CSSProperties } from 'react'

import { EditorContent } from '@tiptap/react'

import type { RichTextAssetsMeta, RichTextTablesMeta } from '#schema'

import preview from '#.storybook/preview'
import {
  ASSET_ID,
  withLibraryRecord,
} from '#cms/assets/image-edit/__fixtures__/image-edit-story-fixtures.jsx'
import { TABLE_A11Y } from '#tiptap/__fixtures__/table-a11y.js'
import { useTestEditor } from '#tiptap/__fixtures__/use-test-editor.js'

const EVERYTHING = `
  <h1>A quiet corner of the Aegean</h1>
  <p>Five houses, <strong>family-owned</strong> and <em>unhurried</em>, with
    <a href="https://example.com">boats to the bays</a>, <mark>open all year</mark>,
    <s>no longer in winter</s> and a code: <code>HARBOUR-24</code>.</p>
  <p>A second paragraph follows the first one.</p>
  <h2>What a day looks like</h2>
  <ul>
    <li><p>Breakfast until noon</p>
      <ul><li><p>Bread from the village</p>
        <ul><li><p>Still warm</p></li></ul>
      </li></ul>
    </li>
    <li><p>A swim before lunch</p></li>
  </ul>
  <ol>
    <li><p>Walk to the harbour</p>
      <ol><li><p>Past the chapel</p></li><li><p>Down the steps</p></li></ol>
    </li>
    <li><p>Take the blue boat</p></li>
  </ol>
  <h3>What guests say</h3>
  <blockquote>
    <p>We came for a week and stayed for the summer.</p>
    <p>The <a href="https://example.com">terrace</a> alone is worth it.</p>
  </blockquote>
  <h4>For the kitchen</h4>
  <pre><code>const guests = houses.flatMap((house) =&gt; house.guests)
serve(guests, { at: 'sunset' })</code></pre>
  <h5>Seasons</h5>
  <table>
    <tr><th><p>House</p></th><th><p>Guests</p></th><th><p>Season</p></th></tr>
    <tr><td><p>Villa Pool</p></td><td><p>8</p></td><td><p>May to October</p></td></tr>
    <tr><td><p>Harbour Loft</p></td><td><p>4</p></td><td><p>All year</p></td></tr>
  </table>
  <div data-asset-id="${ASSET_ID}" data-asset-kind="image" data-asset-width="800"
    data-asset-height="300" data-asset-caption="The old harbour, seen from the terrace"></div>
  <hr>
  <h6>Good to know</h6>
  <p>Every house has a kitchen.</p>
`

const ASSETS: RichTextAssetsMeta = { accept: ['image'], figure: true }
const TABLES: RichTextTablesMeta = {}

const pageStyle: CSSProperties = {
  width: 560,
  padding: 24,
  background: 'var(--blocks-background)',
}

function EveryBlock() {
  const editor = useTestEditor({
    initialHtml: EVERYTHING,
    assets: ASSETS,
    tables: TABLES,
  })
  return (
    <div style={pageStyle}>
      <EditorContent editor={editor} />
    </div>
  )
}

/** How forms and the large editor show each block and mark, where no site styles them. */
const meta = preview.meta({
  title: 'Tiptap/Default Styles',
  component: EveryBlock,
  decorators: [withLibraryRecord],
  parameters: { a11y: TABLE_A11Y },
})

export const Light = meta.story({ globals: { theme: 'light' } })

export const Dark = meta.story({ globals: { theme: 'dark' } })
