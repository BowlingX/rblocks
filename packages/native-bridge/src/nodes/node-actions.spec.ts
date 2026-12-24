import { describe, expect, it, vi } from 'vitest'

import {
  createPanelDocument,
  createSymbolDocument,
} from '#__fixtures__/demo-document.js'
import { stepHistory } from '#commands/node-edits.js'

import { createEditorApis } from './editor-apis.js'
import { runNodeAction, selectedNodeOf } from './node-actions.js'

function demo() {
  const { doc, ids } = createPanelDocument()
  const apis = createEditorApis()
  let slide = 0
  const handle = {
    nextSlide: vi.fn(() => {
      slide += 1
    }),
    slide: () => slide,
  }
  return { doc, apis, handle, ids }
}

describe('selectedNodeOf', () => {
  it("reports the component's parent and its actions with their icons and disabled states", async () => {
    const { doc, apis, handle, ids } = demo()
    apis.register(ids.panel, handle)
    const selected = await selectedNodeOf(doc, apis, ids.panel)
    expect(selected).toMatchObject({
      nodeId: ids.panel,
      parentId: ids.container,
    })
    expect(selected?.actions.map(({ id, disabled }) => [id, disabled])).toEqual(
      [
        ['toggle', false],
        ['next', false],
        ['reset', false],
      ],
    )
    expect(selected?.actions[0]?.icon?.svg).toContain('lucide-chevron-down')
    expect(selected?.actions[1]?.icon?.svg).toContain(
      'xmlns="http://www.w3.org/2000/svg"',
    )
    expect(selected?.actions[2]?.icon).toBeNull()
  })

  it('names the symbol a node shows', async () => {
    const { doc, ids } = createSymbolDocument()
    const symbolId = doc.getSymbolRefId(ids.symbolRef)
    expect(symbolId).not.toBeNull()
    expect(
      await selectedNodeOf(doc, createEditorApis(), ids.symbolRef),
    ).toMatchObject({ actions: [], knobs: [], symbolId })
  })

  it('answers no actions for components without them, no parent at the root, and null once the node is gone', async () => {
    const { doc, apis, ids } = demo()
    expect(await selectedNodeOf(doc, apis, ids.container)).toEqual({
      nodeId: ids.container,
      parentId: null,
      actions: [],
      knobs: [],
      symbolId: null,
      insertsAfter: true,
    })
    doc.deleteNode(ids.panel)
    expect(await selectedNodeOf(doc, apis, ids.panel)).toBeNull()
  })
})

describe('runNodeAction', () => {
  it('edits props as one undo step and reports the dynamic icon after it', async () => {
    const { doc, apis, ids } = demo()
    const versions = apis.versions.getState().version
    expect(runNodeAction(doc, apis, ids.panel, 'toggle')).toEqual({
      ran: true,
    })
    expect(doc.getNode(ids.panel)?.props?.['open']).toBe(true)
    expect(apis.versions.getState().version).toBeGreaterThan(versions)
    const selected = await selectedNodeOf(doc, apis, ids.panel)
    expect(selected?.actions[0]?.icon?.svg).toContain('lucide-chevron-up')
    stepHistory(doc, 'undo')
    expect(doc.getNode(ids.panel)?.props?.['open']).toBe(false)
  })

  it("calls the component's api in every frame and leaves the props and history alone", async () => {
    const { doc, apis, handle, ids } = demo()
    const other = { nextSlide: vi.fn(), slide: () => 0 }
    apis.register(ids.panel, handle)
    apis.register(ids.panel, other)
    expect(runNodeAction(doc, apis, ids.panel, 'next')).toEqual({ ran: true })
    expect(handle.nextSlide).toHaveBeenCalledOnce()
    expect(other.nextSlide).toHaveBeenCalledOnce()
    expect(doc.undoManager.canUndo()).toBe(false)
    runNodeAction(doc, apis, ids.panel, 'next')
    const selected = await selectedNodeOf(doc, apis, ids.panel)
    expect(selected?.actions[1]?.disabled).toBe(true)
  })

  it('runs nothing for a disabled or unknown action, or a node that is gone', () => {
    const { doc, apis, ids } = demo()
    runNodeAction(doc, apis, ids.panel, 'reset')
    expect(runNodeAction(doc, apis, ids.panel, 'reset')).toEqual({
      ran: false,
    })
    expect(runNodeAction(doc, apis, ids.panel, 'missing')).toEqual({
      ran: false,
    })
    expect(runNodeAction(doc, apis, ids.container, 'toggle')).toEqual({
      ran: false,
    })
    doc.deleteNode(ids.panel)
    expect(runNodeAction(doc, apis, ids.panel, 'toggle')).toEqual({
      ran: false,
    })
  })

  it('stops reaching a frame once it unregisters', () => {
    const { doc, apis, handle, ids } = demo()
    const unregister = apis.register(ids.panel, handle)
    unregister()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    runNodeAction(doc, apis, ids.panel, 'next')
    expect(handle.nextSlide).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})
