import type { Editor } from '@tiptap/react'
import type * as Y from 'yjs'

import { act, fireEvent, render } from '@testing-library/react'
import { EditorContent, useEditor } from '@tiptap/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it } from 'vitest'

import type { AssetRecord, AssetRecords } from '#cms/assets/asset-records.js'
import type { RichTextAssetsMeta } from '#schema'

import { AssetRecordsContext } from '#cms/assets/asset-records-context.js'
import {
  appendAssetNode,
  createRichTextFragment,
} from '#tiptap/__fixtures__/collab-fragment.js'

import { ASSET_NODE_NAME } from './asset-attrs.js'
import { useTiptapExtensions } from './use-tiptap-extensions.js'

const assets: RichTextAssetsMeta = { image: {} }
const figureAssets: RichTextAssetsMeta = {
  image: {},
  figure: true,
  map: (source: { customMetadata: { copyright?: string } | null }) => ({
    caption: source.customMetadata?.copyright,
  }),
}
const editorProps = { attributes: { class: 'editor' } }

let editor: Editor | null = null

function Field({
  fragment,
  figure,
}: {
  fragment: Y.XmlFragment
  figure?: boolean
}) {
  const extensions = useTiptapExtensions({
    fragment,
    assets: figure ? figureAssets : assets,
  })
  editor = useEditor(
    { extensions, immediatelyRender: true, injectCSS: false, editorProps },
    [extensions],
  )
  return <EditorContent editor={editor} />
}

const settle = () =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))

function assetPos() {
  let found = -1
  editor?.state.doc.descendants((node, pos) => {
    if (node.type.name === ASSET_NODE_NAME) found = pos
  })
  return found
}

const isOutlined = () =>
  !!editor?.view.dom.querySelector('.ProseMirror-selectednode')

describe('AssetNodeView selection', () => {
  it('keeps the outline after an edit above the node', async () => {
    const { fragment } = createRichTextFragment('before')
    appendAssetNode(fragment)
    render(<Field fragment={fragment} />)
    editor?.setEditable(true)

    editor?.commands.setNodeSelection(assetPos())
    await settle()
    expect(isOutlined()).toBe(true)

    editor?.commands.insertContentAt(3, 'XYZ')
    editor?.commands.setNodeSelection(assetPos())
    await settle()

    expect(isOutlined()).toBe(true)
  })
})

describe('AssetNodeView image', () => {
  it('positions the image on the focal point of the delivered frame', async () => {
    const { fragment } = createRichTextFragment('before')
    appendAssetNode(fragment, {
      image: { focus: { x: 0.2, y: 0.7 }, rotate: 90 },
    })
    render(<Field fragment={fragment} />)
    await settle()

    const img = editor?.view.dom.querySelector('img')
    expect(img?.style.objectPosition).toBe('30.00% 20.00%')
  })
})

const libraryRecord: AssetRecord = {
  mimeType: 'image/png',
  width: 800,
  height: 500,
  thumbhash: null,
  altText: 'Library alt',
  caption: null,
  customMetadata: null,
  watermark: false,
  watermarkPosition: null,
  updatedAt: '2026-01-01T00:00:00Z',
}

function lateRecords(initial?: AssetRecord) {
  let record = initial
  const listeners = new Set<() => void>()
  const records: AssetRecords = {
    read: () => record,
    load: () => Promise.resolve(),
    gone: () => false,
    watch: () => () => {},
    subscribe: (_id, onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
  }
  const arrive = (next: AssetRecord) => {
    record = next
    for (const listener of listeners) listener()
  }
  return { records, arrive }
}

describe('AssetNodeView record', () => {
  it('paints the record dimensions with the first image', async () => {
    const { fragment } = createRichTextFragment('before')
    appendAssetNode(fragment)
    render(
      <AssetRecordsContext value={lateRecords(libraryRecord).records}>
        <Field fragment={fragment} />
      </AssetRecordsContext>,
    )
    await settle()

    const img = editor?.view.dom.querySelector('img')
    expect(img?.getAttribute('width')).toBe('800')
    expect(img?.getAttribute('height')).toBe('500')
  })

  it('shows a removed placeholder and requests no image for a gone asset', async () => {
    const { fragment } = createRichTextFragment('before')
    appendAssetNode(fragment)
    const records: AssetRecords = {
      ...lateRecords().records,
      read: () => null,
      gone: () => true,
    }
    render(
      <IntlProvider locale="en">
        <AssetRecordsContext value={records}>
          <Field fragment={fragment} />
        </AssetRecordsContext>
      </IntlProvider>,
    )
    await settle()

    expect(editor?.view.dom.querySelector('img')).toBeNull()
    expect(editor?.view.dom.textContent).toContain(
      'This asset is no longer in the library',
    )
  })

  it('shows the library alt on the same image once the record arrives', async () => {
    const { records, arrive } = lateRecords()
    const { fragment } = createRichTextFragment('before')
    appendAssetNode(fragment)
    render(
      <AssetRecordsContext value={records}>
        <Field fragment={fragment} />
      </AssetRecordsContext>,
    )
    await settle()
    const img = editor?.view.dom.querySelector('img')
    expect(img?.getAttribute('alt')).toBe('')
    expect(img?.hasAttribute('src')).toBe(false)

    act(() => arrive(libraryRecord))
    await settle()

    expect(editor?.view.dom.querySelector('img')).toBe(img)
    expect(img?.getAttribute('alt')).toBe('Library alt')
  })
})

describe('AssetNodeView caption', () => {
  it('writes the caption typed into the figcaption on blur, and only when it changed', async () => {
    const { fragment } = createRichTextFragment('before')
    appendAssetNode(fragment)
    render(
      <IntlProvider locale="en">
        <Field fragment={fragment} figure />
      </IntlProvider>,
    )
    act(() => editor?.setEditable(true))
    await settle()
    const caption = editor!.view.dom.querySelector('figcaption')!
    const stored = () => editor?.state.doc.nodeAt(assetPos())?.attrs['caption']

    fireEvent.focus(caption)
    fireEvent.blur(caption)
    expect(stored()).toBeNull()

    fireEvent.focus(caption)
    caption.textContent = 'On the\nroof'
    fireEvent.input(caption)
    fireEvent.blur(caption)
    expect(stored()).toBe('On the roof')
  })

  it('keeps an inherited caption inherited when it refreshes while focused', async () => {
    const credited = (copyright: string) => ({
      ...libraryRecord,
      customMetadata: { copyright },
    })
    const { records, arrive } = lateRecords(credited('ACME 2025'))
    const { fragment } = createRichTextFragment('before')
    appendAssetNode(fragment)
    render(
      <IntlProvider locale="en">
        <AssetRecordsContext value={records}>
          <Field fragment={fragment} figure />
        </AssetRecordsContext>
      </IntlProvider>,
    )
    act(() => editor?.setEditable(true))
    await settle()
    const caption = editor!.view.dom.querySelector('figcaption')!
    expect(caption.textContent).toBe('ACME 2025')

    fireEvent.focus(caption)
    act(() => arrive(credited('ACME 2026')))
    await settle()
    expect(caption.textContent).toBe('ACME 2025')
    fireEvent.blur(caption)
    await settle()

    expect(editor?.state.doc.nodeAt(assetPos())?.attrs['caption']).toBeNull()
    expect(caption.textContent).toBe('ACME 2026')
  })
})
