// @vitest-environment jsdom
import { DisposableEditor } from '@rblocks/core/internal/tiptap/__fixtures__/disposable-editor.js'
import { buildExtensions } from '@rblocks/core/tiptap/schema'
import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { RichtextAssets } from '#protocol'

import type { FieldAssets, FieldEditor } from './richtext-store.js'

import {
  editAsset,
  fieldAssets,
  insertAsset,
  selectedAsset,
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
  it('announces nothing for a field without assets', () => {
    expect(fieldAssets({}).announced).toBeNull()
  })

  it('places images and videos and links every kind by default', () => {
    expect(fieldAssets({ assets: {} }).announced).toEqual(OPTIONS)
  })

  it('narrows to the kinds the field accepts and places no blocks in a single block field', () => {
    expect(
      fieldAssets({ assets: { accept: ['other', 'image'] } }).announced,
    ).toEqual({ ...OPTIONS, blocks: ['image'], accept: ['other', 'image'] })
    const heading = { singleBlock: { tag: 'heading' }, assets: {} } as const
    expect(fieldAssets(heading).announced?.blocks).toEqual([])
  })

  it('carries what the image edit dialog offers', () => {
    const overrides = {
      keys: ['credit'],
      schema: { safeParse: () => ({ success: true }), shape: {} },
    }
    const assets = fieldAssets({
      assets: { imageEdit: false, figure: true, overrides },
    })
    expect(assets.announced).toMatchObject({
      imageEdit: false,
      caption: true,
      overrideKeys: ['credit'],
    })
    expect(assets.edit).toEqual({ imageEdit: false, caption: true, overrides })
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

  function placing(blocks: RichtextAssets['blocks']): FieldAssets {
    return { announced: { ...OPTIONS, blocks }, edit: {} }
  }

  it('places a block of a kind the field places after the selection', () => {
    using editor = createEditor()
    editor.commands.setTextSelection(6)
    expect(
      insertAsset(fieldEditor(editor), placing(['image', 'video']), {
        asset: clip,
      }),
    ).toBe(true)
    expect(blocksOf(editor)).toEqual([
      expect.objectContaining({ id: CLIP, kind: 'video' }),
    ])
  })

  it('refuses kinds the field does not place as blocks', () => {
    using editor = createEditor()
    const file = { $asset: true, id: CLIP, kind: 'other' } as const
    const all = placing(['image', 'video'])
    expect(
      insertAsset(fieldEditor(editor), placing(['image']), { asset: clip }),
    ).toBe(false)
    expect(insertAsset(fieldEditor(editor), all, { asset: file })).toBe(false)
    expect(insertAsset(fieldEditor(editor), null, { asset: clip })).toBe(false)
    expect(blocksOf(editor)).toEqual([])
  })
})

describe('editAsset', () => {
  const live = { credit: 'Ada', license: 'CC BY' }
  const overrides = {
    keys: ['credit', 'license', 'year'],
    schema: z
      .strictObject({
        credit: z.string(),
        license: z.string(),
        year: z.number().int(),
      })
      .partial(),
  }
  const ALL: FieldAssets = {
    announced: OPTIONS,
    edit: { caption: true, overrides },
  }

  function editSelected(...blocks: JSONContent[]) {
    const editor = createEditor(...blocks)
    editor.commands.setNodeSelection(FIRST_BLOCK)
    return editor
  }

  it('writes the changed keys onto the selected block and merges the override', () => {
    using editor = editSelected(
      block(PHOTO, { alt: 'Old', priority: true, metadata: live }),
    )
    const ran = editAsset(fieldEditor(editor), ALL, {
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

  it('trims alt text and captions as the dialog does, a blank caption inheriting again', () => {
    using editor = editSelected(block(PHOTO, { caption: 'Old' }))
    editAsset(fieldEditor(editor), ALL, {
      id: PHOTO,
      changes: { alt: '  Harbour ', caption: '   ' },
    })
    expect(blocksOf(editor)[0]).toMatchObject({ alt: 'Harbour', caption: null })
  })

  it('clears an override that has no keys left', () => {
    using editor = editSelected(block(PHOTO, { metadata: { credit: 'Ada' } }))
    editAsset(fieldEditor(editor), ALL, {
      id: PHOTO,
      changes: {},
      metadata: { credit: null },
    })
    expect(blocksOf(editor)[0]?.['metadata']).toBeNull()
  })

  it('runs without a write when the edit changes nothing', () => {
    using editor = editSelected(
      block(PHOTO, { alt: 'Harbour', metadata: live }),
    )
    const before = editor.state.doc
    expect(
      editAsset(fieldEditor(editor), ALL, {
        id: PHOTO,
        changes: { alt: 'Harbour', priority: false },
        metadata: {},
      }),
    ).toBe(true)
    expect(editor.state.doc).toBe(before)
  })

  it('finds the only block of the asset when the selection moved away', () => {
    using editor = createEditor(block(CLIP), block(PHOTO))
    editor.commands.setTextSelection(2)
    const image = { crop: { x: 0, y: 0, width: 0.5, height: 1 } }
    expect(
      editAsset(fieldEditor(editor), ALL, { id: PHOTO, changes: { image } }),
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
    expect(editAsset(fieldEditor(editor), ALL, { id: PHOTO, ...edit })).toBe(
      false,
    )
    expect(editAsset(fieldEditor(editor), ALL, { id: CLIP, ...edit })).toBe(
      false,
    )
  })

  it('keeps image edits off other kinds', () => {
    using editor = editSelected(block(CLIP, { kind: 'video' }))
    const changes = { watermark: true, image: { flipH: true } }
    const before = editor.state.doc
    expect(editAsset(fieldEditor(editor), ALL, { id: CLIP, changes })).toBe(
      true,
    )
    expect(editor.state.doc).toBe(before)
    editAsset(fieldEditor(editor), ALL, {
      id: CLIP,
      changes: { ...changes, alt: 'Clip' },
      metadata: { credit: 'Ada' },
    })
    expect(blocksOf(editor)[0]).toMatchObject({
      alt: 'Clip',
      watermark: null,
      image: null,
      metadata: null,
    })
  })

  it('takes a crop off its float noise', () => {
    using editor = editSelected(block(PHOTO))
    const crop = { x: 0.3, y: 0, width: 0.7000000000000002, height: 1 }
    editAsset(fieldEditor(editor), ALL, {
      id: PHOTO,
      changes: { image: { crop, rotate: 90 } },
    })
    expect(blocksOf(editor)[0]?.['image']).toEqual({
      crop: { x: 0.3, y: 0, width: 0.7, height: 1 },
      rotate: 90,
    })
  })

  it('refuses a crop outside the image and keeps the image options', () => {
    using editor = editSelected(block(PHOTO, { image: { flipH: true } }))
    const crop = { x: 0.6, y: 0, width: 0.6, height: 1 }
    expect(() =>
      editAsset(fieldEditor(editor), ALL, {
        id: PHOTO,
        changes: { alt: 'Harbour', image: { crop, rotate: 90 } },
      }),
    ).toThrow(expect.objectContaining({ code: 'rejected' }))
    expect(blocksOf(editor)[0]).toMatchObject({
      alt: null,
      image: { flipH: true },
    })
  })

  it('refuses what the field does not offer', () => {
    using editor = editSelected(block(PHOTO, { metadata: live }))
    const none: FieldAssets = {
      announced: OPTIONS,
      edit: { imageEdit: false, caption: false },
    }
    const refused: (Omit<Parameters<typeof editAsset>[2], 'id'> & {
      assets: FieldAssets
    })[] = [
      { assets: none, changes: { image: { flipH: true } } },
      { assets: none, changes: { caption: 'Harbour' } },
      { assets: none, changes: {}, metadata: { credit: null } },
      { assets: ALL, changes: {}, metadata: { camera: 'Leica' } },
      { assets: ALL, changes: {}, metadata: { year: 'last' } },
    ]
    for (const { assets, ...edit } of refused) {
      expect(() =>
        editAsset(fieldEditor(editor), assets, { id: PHOTO, ...edit }),
      ).toThrow(expect.objectContaining({ code: 'rejected' }))
    }
    expect(blocksOf(editor)[0]).toMatchObject({ metadata: live })
    expect(
      editAsset(fieldEditor(editor), none, {
        id: PHOTO,
        changes: { image: null },
      }),
    ).toBe(true)
  })
})
