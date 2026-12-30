// @vitest-environment jsdom
import { DisposableEditor } from '@rblocks/core/internal/tiptap/__fixtures__/disposable-editor.js'
import { pm } from '@rblocks/core/internal/tiptap/__fixtures__/pm-builder.js'
import { buildExtensions } from '@rblocks/core/tiptap/schema'
import { describe, expect, it, vi } from 'vitest'

import { measureContent, placeContent } from './content-layout.js'

const PHOTO = '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d'

describe('the selected asset', () => {
  it('is measured without its caption and placed with the blocks', () => {
    using editor = new DisposableEditor({
      element: document.createElement('div'),
      extensions: buildExtensions(),
      content: pm.doc(pm.p('Hello'), {
        type: 'asset',
        attrs: { id: PHOTO, kind: 'image' },
      }),
    })
    expect(measureContent(editor).asset).toBeNull()

    editor.commands.setNodeSelection(7)
    const block = editor.view.nodeDOM(7) as HTMLElement
    const media = block.querySelector('img') ?? block
    vi.spyOn(media, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(10, 40, 320, 180),
    )
    const content = measureContent(editor)
    expect(content.asset).toEqual({ x: 10, y: 40, width: 320, height: 180 })
    const placed = placeContent(content, (rect) => ({
      ...rect,
      x: rect.x + 100,
    }))
    expect(placed.asset?.x).toBe(110)
  })
})
