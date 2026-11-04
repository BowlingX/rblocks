// @vitest-environment jsdom
import { DisposableEditor } from '@rblocks/core/internal/tiptap/__fixtures__/disposable-editor.js'
import { buildExtensions } from '@rblocks/core/tiptap/schema'
import { describe, expect, it } from 'vitest'

import type { RichtextAssets } from '#protocol'

import type { FieldEditor } from './richtext-store.js'

import {
  editAsset,
  fieldAssets,
  insertAsset,
  selectedAsset,
  showAssetCaption,
} from './asset-blocks.js'
import { toolLayout, toolState } from './tool-model.js'

const PHOTO = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'
const CLIP = '6b7c8d9e-0f1a-4b2c-9d3e-4f5a6b7c8d9e'

interface JSONContent {
  type: string
  attrs?: Record<string, unknown>
  content?: JSONContent[]
  text?: string
}

const OPTIONS: RichtextAssets = {
  blocks: ['image', 'video'],
  accept: ['image', 'video', 'other'],
  imageEdit: true,
  caption: false,
  overrideKeys: [],
}

function block(id: string, attrs: Record<string, unknown> = {}): JSONContent {
  return { type: 'asset', attrs: { id, kind: 'image', ...attrs } }
}

const TEXT: JSONContent = {
  type: 'paragraph',
  content: [{ type: 'text', text: 'Hello' }],
}

function createEditor(...blocks: JSONContent[]) {
  return new DisposableEditor({
    element: document.createElement('div'),
    extensions: buildExtensions(),
    content: { type: 'doc', content: [TEXT, ...blocks] },
  })
}

function fieldEditor(editor: DisposableEditor) {
  return editor as unknown as FieldEditor
}

/** The position of the first block after the paragraph. */
const FIRST_BLOCK = 7

function blocksOf(editor: DisposableEditor) {
  const attrs: Record<string, unknown>[] = []
  editor.state.doc.forEach((node) => {
    if (node.type.name === 'asset') attrs.push(node.attrs)
  })
  return attrs
}

describe('fieldAssets', () => {
  it('has nothing for a field without assets', () => {
    expect(fieldAssets({})).toBeNull()
  })

  it('places images and videos and links every kind by default', () => {
    expect(fieldAssets({ assets: {} })).toEqual(OPTIONS)
  })

  it('narrows to the kinds the field accepts and places no blocks in a single block field', () => {
    expect(fieldAssets({ assets: { accept: ['other', 'image'] } })).toEqual({
      ...OPTIONS,
      blocks: ['image'],
      accept: ['other', 'image'],
    })
    const heading = { singleBlock: { tag: 'heading' }, assets: {} } as const
    expect(fieldAssets(heading)?.blocks).toEqual([])
  })

  it('carries what the image edit dialog offers', () => {
    const overrides = {
      keys: ['credit'],
      schema: { safeParse: () => ({ success: true }), shape: {} },
    }
    expect(
      fieldAssets({ assets: { imageEdit: false, figure: true, overrides } }),
    ).toMatchObject({
      imageEdit: false,
      caption: true,
      overrideKeys: ['credit'],
    })
  })
})

describe('selectedAsset', () => {
  it('is the placement of the selected block and nothing on text', () => {
    using editor = createEditor(
      block(PHOTO, { alt: 'Harbour', priority: true }),
    )
    editor.commands.setTextSelection(2)
    expect(selectedAsset(fieldEditor(editor))).toBeNull()
    editor.commands.setNodeSelection(FIRST_BLOCK)
    expect(selectedAsset(fieldEditor(editor))).toEqual({
      $asset: true,
      id: PHOTO,
      kind: 'image',
      alt: 'Harbour',
      priority: true,
    })
  })

  it('reaches native in the tool state', () => {
    using editor = createEditor(block(PHOTO))
    const layout = toolLayout(fieldEditor(editor), { assets: {} })
    editor.commands.setNodeSelection(FIRST_BLOCK)
    expect(toolState(fieldEditor(editor), layout).asset).toMatchObject({
      id: PHOTO,
    })
    editor.commands.setTextSelection(2)
    expect(toolState(fieldEditor(editor), layout)).not.toHaveProperty('asset')
  })
})

describe('insertAsset', () => {
  const clip = { $asset: true, id: CLIP, kind: 'video' } as const

  it('places a block of a kind the field places after the selection', () => {
    using editor = createEditor()
    editor.commands.setTextSelection(6)
    expect(insertAsset(fieldEditor(editor), OPTIONS, { asset: clip })).toBe(
      true,
    )
    expect(blocksOf(editor)).toEqual([
      expect.objectContaining({ id: CLIP, kind: 'video' }),
    ])
  })

  it('refuses kinds the field does not place as blocks', () => {
    using editor = createEditor()
    const images = { ...OPTIONS, blocks: ['image'] } satisfies RichtextAssets
    const file = { $asset: true, id: CLIP, kind: 'other' } as const
    expect(insertAsset(fieldEditor(editor), images, { asset: clip })).toBe(
      false,
    )
    expect(insertAsset(fieldEditor(editor), OPTIONS, { asset: file })).toBe(
      false,
    )
    expect(insertAsset(fieldEditor(editor), null, { asset: clip })).toBe(false)
    expect(blocksOf(editor)).toEqual([])
  })
})

describe('editAsset', () => {
  const live = { credit: 'Ada', license: 'CC BY' }

  it('writes the changed keys onto the selected block and merges the override', () => {
    using editor = createEditor(
      block(PHOTO, { alt: 'Old', priority: true, metadata: live }),
    )
    editor.commands.setNodeSelection(FIRST_BLOCK)
    const ran = editAsset(fieldEditor(editor), {
      id: PHOTO,
      changes: { alt: null, priority: false, caption: 'Harbour' },
      metadata: { credit: 'Grace', license: null, year: 2026 },
    })
    expect(ran).toBe(true)
    expect(blocksOf(editor)[0]).toMatchObject({
      alt: null,
      priority: null,
      caption: 'Harbour',
      metadata: { credit: 'Grace', year: 2026 },
    })
  })

  it('clears an override that has no keys left', () => {
    using editor = createEditor(block(PHOTO, { metadata: { credit: 'Ada' } }))
    editor.commands.setNodeSelection(FIRST_BLOCK)
    editAsset(fieldEditor(editor), {
      id: PHOTO,
      changes: {},
      metadata: { credit: null },
    })
    expect(blocksOf(editor)[0]?.['metadata']).toBeNull()
  })

  it('finds the only block of the asset when the selection moved away', () => {
    using editor = createEditor(block(CLIP), block(PHOTO))
    editor.commands.setTextSelection(2)
    const image = { crop: { x: 0, y: 0, width: 0.5, height: 1 } }
    expect(
      editAsset(fieldEditor(editor), { id: PHOTO, changes: { image } }),
    ).toBe(true)
    expect(blocksOf(editor).map((attrs) => attrs['image'])).toEqual([
      null,
      image,
    ])
  })

  it('refuses an asset no block or several blocks show', () => {
    using editor = createEditor(block(PHOTO), block(PHOTO))
    editor.commands.setTextSelection(2)
    const edit = { changes: { alt: 'Harbour' } }
    expect(editAsset(fieldEditor(editor), { id: PHOTO, ...edit })).toBe(false)
    expect(editAsset(fieldEditor(editor), { id: CLIP, ...edit })).toBe(false)
  })

  it('keeps image edits off other kinds', () => {
    using editor = createEditor(block(CLIP, { kind: 'video' }))
    editor.commands.setNodeSelection(FIRST_BLOCK)
    const changes = { watermark: true, image: { flipH: true } }
    expect(editAsset(fieldEditor(editor), { id: CLIP, changes })).toBe(false)
    expect(
      editAsset(fieldEditor(editor), {
        id: CLIP,
        changes: { ...changes, alt: 'Clip' },
        metadata: { credit: 'Ada' },
      }),
    ).toBe(true)
    expect(blocksOf(editor)[0]).toMatchObject({
      alt: 'Clip',
      watermark: null,
      image: null,
      metadata: null,
    })
  })
})

describe('showAssetCaption', () => {
  it('hides the caption of the selected block and lets it inherit again', () => {
    using editor = createEditor(block(PHOTO))
    editor.commands.setNodeSelection(FIRST_BLOCK)
    expect(showAssetCaption(fieldEditor(editor), false)).toBe(true)
    expect(blocksOf(editor)[0]?.['caption']).toBe(false)
    expect(showAssetCaption(fieldEditor(editor), true)).toBe(true)
    expect(blocksOf(editor)[0]?.['caption']).toBeNull()
  })

  it('refuses while no block is selected', () => {
    using editor = createEditor(block(PHOTO))
    editor.commands.setTextSelection(2)
    expect(showAssetCaption(fieldEditor(editor), false)).toBe(false)
  })
})
