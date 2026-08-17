import type { Editor } from '@tiptap/react'

import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { usePointerHideExemption } from './use-pointer-hide-exemption.js'

function setup() {
  const editorDom = document.createElement('div')
  const menu = document.createElement('div')
  document.body.append(editorDom, menu)

  const editor = { view: { dom: editorDom } } as unknown as Editor
  renderHook(() => usePointerHideExemption(editor, { current: menu }))

  const downstream = vi.fn()
  editorDom.addEventListener('blur', downstream)

  return {
    downstream,
    enter: () => menu.dispatchEvent(new PointerEvent('pointerenter')),
    leave: () => menu.dispatchEvent(new PointerEvent('pointerleave')),
    blur: (relatedTarget: EventTarget | null = null) =>
      editorDom.dispatchEvent(new FocusEvent('blur', { relatedTarget })),
  }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('usePointerHideExemption', () => {
  it('withholds a targetless blur while the pointer is over the menu', () => {
    const { downstream, enter, blur } = setup()

    enter()
    blur()
    expect(downstream).not.toHaveBeenCalled()
  })

  it('lets a targetless blur through once the pointer leaves', () => {
    const { downstream, enter, leave, blur } = setup()

    enter()
    leave()
    blur()
    expect(downstream).toHaveBeenCalledOnce()
  })

  it('lets a targetless blur through when the pointer never arrived', () => {
    const { downstream, blur } = setup()

    blur()
    expect(downstream).toHaveBeenCalledOnce()
  })

  it('never withholds a blur that names where focus went', () => {
    const { downstream, enter, blur } = setup()

    enter()
    blur(document.createElement('button'))
    expect(downstream).toHaveBeenCalledOnce()
  })
})
