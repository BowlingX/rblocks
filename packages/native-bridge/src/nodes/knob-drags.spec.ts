import { describe, expect, it } from 'vitest'

import { createPanelDocument } from '#__fixtures__/demo-document.js'

import { knobDrags } from './knob-drags.js'
import { knobBindingOf } from './node-knobs.js'

const key = 'paddingTop:top:inside'

function drags() {
  const { doc, ids } = createPanelDocument()
  let commits = 0
  const knobs = knobDrags(doc, (write) => {
    commits += 1
    write()
  })
  const value = () => knobBindingOf(doc, ids.panel, key)!.read()
  return { doc, ids, knobs, value, commits: () => commits }
}

describe('knobDrags', () => {
  it('writes a drag as one undo step and skips a repeat of the snapped value', () => {
    const { doc, ids, knobs, value, commits } = drags()
    knobs.begin({ nodeId: ids.panel, key })
    knobs.set({ nodeId: ids.panel, key, value: 30 })
    knobs.set({ nodeId: ids.panel, key, value: 31 })
    knobs.set({ nodeId: ids.panel, key, value: 40 })
    expect(commits()).toBe(2)
    knobs.end(false)
    expect(value()).toBe(40)
    doc.undoManager.undo()
    expect(value()).toBe(16)
  })

  it('writes only the knob the drag began on, and ignores steps while it runs', () => {
    const { ids, knobs, value, commits } = drags()
    knobs.begin({ nodeId: ids.panel, key })
    knobs.set({ nodeId: ids.container, key, value: 40 })
    knobs.set({ nodeId: ids.panel, key: 'margin', value: 40 })
    knobs.step({ nodeId: ids.panel, key, steps: 1 })
    expect(commits()).toBe(0)
    knobs.end(true)
    knobs.set({ nodeId: ids.panel, key, value: 40 })
    expect(value()).toBe(16)
  })

  it('ends the drag once the selection leaves its node, and steps after it apart', () => {
    const { doc, ids, knobs, value } = drags()
    knobs.begin({ nodeId: ids.panel, key })
    knobs.set({ nodeId: ids.panel, key, value: 24 })
    knobs.leave([ids.panel])
    knobs.set({ nodeId: ids.panel, key, value: 32 })
    knobs.leave([ids.container])
    knobs.set({ nodeId: ids.panel, key, value: 48 })
    knobs.step({ nodeId: ids.panel, key, steps: 2 })
    expect(value()).toBe(40)
    doc.undoManager.undo()
    expect(value()).toBe(32)
    doc.undoManager.undo()
    expect(value()).toBe(16)
  })
})
