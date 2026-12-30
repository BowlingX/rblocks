import type { Editor } from '@tiptap/react'

import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { usePointerHideExemption } from './use-pointer-hide-exemption.js'

function fakeEditor(dom: HTMLElement, mounted: boolean) {
  const onMount = new Set<() => void>()
  let isMounted = mounted
  const editor = {
    get isDestroyed() {
      return !isMounted
    },
    get view() {
      if (!isMounted) throw new Error('The editor view is not available.')
      return { dom }
    },
    on: (_event: string, listener: () => void) => onMount.add(listener),
    off: (_event: string, listener: () => void) => onMount.delete(listener),
  }
  const mount = () => {
    isMounted = true
    for (const listener of onMount) listener()
  }
  return { editor: editor as unknown as Editor, mount }
}

function setup(mounted = true) {
  const editorDom = document.createElement('div')
  const menu = document.createElement('div')
  document.body.append(editorDom, menu)

  const plugin = vi.fn()
  menu.tabIndex = 0
  menu.innerHTML = '<div><button></button></div>'
  menu.addEventListener('mousedown', plugin, { capture: true })

  const { editor, mount } = fakeEditor(editorDom, mounted)
  renderHook(() => usePointerHideExemption(editor, { current: menu }))

  const downstream = vi.fn()
  editorDom.addEventListener('blur', downstream)

  return {
    mount,
    downstream,
    plugin,
    press: (selector: string) =>
      menu
        .querySelector(selector)!
        .dispatchEvent(
          new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
        ),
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
  it('waits for the view to mount before exempting the pointer', () => {
    const { mount, downstream, enter, blur } = setup(false)

    mount()
    enter()
    blur()
    expect(downstream).not.toHaveBeenCalled()
  })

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

  it('keeps the focus on a press beside the controls, unseen by the plugin', () => {
    const { plugin, press } = setup()

    expect(press('div')).toBe(false)
    expect(plugin).not.toHaveBeenCalled()
  })

  it('leaves a press on a control alone', () => {
    const { plugin, press } = setup()

    expect(press('button')).toBe(true)
    expect(plugin).toHaveBeenCalledOnce()
  })

  it('never withholds a blur that names where focus went', () => {
    const { downstream, enter, blur } = setup()

    enter()
    blur(document.createElement('button'))
    expect(downstream).toHaveBeenCalledOnce()
  })
})
