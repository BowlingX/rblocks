import { renderHook } from '@testing-library/react'
import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'

import { buildExtensions } from '#tiptap/extensions'

import { useSlashTrigger } from './use-slash-trigger.js'

const editors: Editor[] = []

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy()
})

function setup() {
  const element = document.createElement('div')
  const editor = new Editor({ element, extensions: buildExtensions() })
  editors.push(editor)
  const hook = renderHook(
    ({ enabled }) =>
      useSlashTrigger({
        editor,
        menuKey: 'menu',
        enabled,
        getHandler: () => null,
      }),
    { initialProps: { enabled: true } },
  )
  const installed = () =>
    editor.state.plugins.filter(
      (plugin) => plugin.spec.key === hook.result.current.trigger.key,
    ).length
  return { editor, element, hook, installed }
}

describe('useSlashTrigger', () => {
  it('re-enables while the view is detached without adding the plugin twice', () => {
    const { editor, element, hook, installed } = setup()

    editor.unmount()
    hook.rerender({ enabled: false })
    hook.rerender({ enabled: true })
    editor.mount(element)

    expect(installed()).toBe(1)
  })

  it('keeps the plugin across a remount of the view', () => {
    const { editor, element, installed } = setup()

    editor.unmount()
    editor.mount(element)

    expect(installed()).toBe(1)
  })
})
