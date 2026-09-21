import type { Editor } from '@tiptap/react'
import type * as Y from 'yjs'

import { render } from '@testing-library/react'
import { EditorContent, useEditor } from '@tiptap/react'
import { describe, expect, it } from 'vitest'

import type { RichTextAssetsMeta } from '#schema'

import {
  appendAssetNode,
  createRichTextFragment,
} from '#tiptap/__fixtures__/collab-fragment.js'

import { ASSET_NODE_NAME } from './asset-attrs.js'
import { useTiptapExtensions } from './use-tiptap-extensions.js'

const assets: RichTextAssetsMeta = { image: {} }
const editorProps = { attributes: { class: 'editor' } }

let editor: Editor | null = null

function Field({ fragment }: { fragment: Y.XmlFragment }) {
  const extensions = useTiptapExtensions({ fragment, assets })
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
