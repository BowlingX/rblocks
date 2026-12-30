import { afterEach, describe, expect, it, vi } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { buildExtensions } from '#tiptap/extensions'

import { caretCoords } from './caret-coords.js'

const nothing = { left: 0, right: 0, top: 0, bottom: 0 }

/** An editor on `<p>أين تقيم</p>` in the page, where each character is 10 wide and the last one spans 40 to 50. */
function open(dir: 'ltr' | 'rtl', measured: typeof nothing) {
  const editor = new DisposableEditor({
    extensions: buildExtensions({}),
    content: '<p>أين تقيم</p><p></p>',
  })
  const root = editor.view.dom.parentElement!
  root.dir = dir
  document.body.append(root)
  vi.spyOn(editor.view, 'coordsAtPos').mockReturnValue(measured)
  Range.prototype.getBoundingClientRect = function (this: Range) {
    expect([this.startOffset, this.endOffset]).toEqual([7, 8])
    return new DOMRect(40, 20, 10, 18)
  }
  return editor
}

describe('caretCoords', () => {
  afterEach(() => {
    Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect')
  })

  it('are what the view measures', () => {
    const measured = { left: 5, right: 5, top: 20, bottom: 38 }
    using editor = open('rtl', measured)
    expect(caretCoords(editor.view, 9)).toEqual(measured)
  })

  it.each([
    ['rtl', 40],
    ['ltr', 50],
  ] as const)(
    'are at the end of the last character where the view measures nothing, %s',
    (dir, x) => {
      using editor = open(dir, nothing)
      expect(caretCoords(editor.view, 9)).toEqual({
        left: x,
        right: x,
        top: 20,
        bottom: 38,
      })
    },
  )

  it('stay empty where no character is ahead', () => {
    using editor = open('rtl', nothing)
    expect(caretCoords(editor.view, 1)).toEqual(nothing)
    expect(caretCoords(editor.view, 11)).toEqual(nothing)
  })
})
