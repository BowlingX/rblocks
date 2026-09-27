import { Editor } from '@tiptap/core'
import { describe, expect, it } from 'vitest'

import { buildExtensions } from '#tiptap/extensions'

import type { CapabilitiesParams } from './availability.js'

import { getRichtextCapabilities } from './resolve.js'

const IMAGES: CapabilitiesParams['assets'] = { accept: ['image'] }

function autoItems(params: CapabilitiesParams = {}) {
  return getRichtextCapabilities(null, params).flat()
}

describe('editImage availability', () => {
  it('is offered by a full field that accepts images', () => {
    expect(autoItems({ assets: IMAGES })).toContain('editImage')
    expect(autoItems({ assets: {} })).toContain('editImage')
  })

  it('is withheld without assets, or when images are not accepted', () => {
    expect(autoItems()).not.toContain('editImage')
    expect(autoItems({ assets: null })).not.toContain('editImage')
    expect(autoItems({ assets: { accept: ['video'] } })).not.toContain(
      'editImage',
    )
  })

  it('is withheld when the field turns image editing off', () => {
    expect(autoItems({ assets: { imageEdit: false } })).not.toContain(
      'editImage',
    )
  })

  it('is withheld in every single-block mode, which holds no asset node', () => {
    for (const tag of ['inline', 'paragraph', 'heading'] as const) {
      expect(autoItems({ assets: IMAGES, singleBlock: { tag } })).not.toContain(
        'editImage',
      )
    }
  })

  it('comes last, so appearing on selection does not re-flow the toolbar', () => {
    expect(autoItems({ assets: IMAGES }).at(-1)).toBe('editImage')
  })
})

describe('destroyed editor', () => {
  it('resolves like no editor instead of reading the dropped schema', () => {
    const editor = new Editor({
      element: document.createElement('div'),
      extensions: buildExtensions(),
    })
    editor.destroy()
    expect(getRichtextCapabilities(editor, {})).toEqual(
      getRichtextCapabilities(null, {}),
    )
  })
})
