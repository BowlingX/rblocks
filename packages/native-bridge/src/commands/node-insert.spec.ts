import { createPageDocument } from '@rblocks/core/cms'
import {
  sectionSchema,
  sliderSchema,
} from '@rblocks/core/internal/editor/stories/dnd.story-fixtures.jsx'
import { defineDocument } from '@rblocks/core/schema'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import { demoSchemas } from '#__fixtures__/demo-document.js'
import { createDemoEdit, refusal } from '#__fixtures__/demo-edits.js'
import { createSelectionStore, selectNodes } from '#selection'

import { stepHistory } from './node-edits.js'
import {
  insertNode,
  insertOptions,
  insertPlaces,
  insertRule,
  insertsAfter,
  insertTargets,
} from './node-insert.js'

/** A slider with one slide in a document whose root takes only what `allowed` lists, set after the nodes went in. */
function restricted(allowed: 'slider' | 'section') {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: {
      ...demoSchemas,
      slider: { ...sliderSchema, category: 'Media' },
    },
    documentTypeRegistry: {
      slider: defineDocument({
        type: 'slider',
        meta: z.object({}),
        allowedTypes: [sliderSchema],
      }),
      section: defineDocument({
        type: 'section',
        meta: z.object({}),
        allowedTypes: [sectionSchema],
      }),
    },
  })
  const slider = doc.addNode('root', 'slider')
  const slide = doc.addNode(`${slider}:slides`, 'slide')
  doc.getMeta().set('type', allowed)
  doc.undoManager.clear()
  return { doc, ids: { slider, slide } }
}

const component = (type: string) => ({ kind: 'component', type }) as const

const footer = {
  kind: 'symbol',
  symbolId: 'sym_footer',
  name: 'Footer',
} as const

describe('insertNode', () => {
  it('adds a component with its defaults at a target as one undo step and selects it', () => {
    const { doc, ids, selection } = createDemoEdit()
    const { nodeId } = insertNode(doc, selection, component('card'), {
      targetId: ids.first,
      position: 'after',
    })
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, nodeId, ids.second])
    expect(doc.getNodeProps(nodeId)).toMatchObject({ label: 'Card' })
    expect(selection.getState().nodeIds).toEqual([nodeId])
    expect(stepHistory(doc, 'undo')).toEqual({ ran: true })
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second])
    expect(stepHistory(doc, 'undo')).toEqual({ ran: false })
    stepHistory(doc, 'redo')
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, nodeId, ids.second])
  })

  it('adds to the end of a slot and before a node, with the slots the component declares', () => {
    const { doc, ids, selection } = createDemoEdit()
    const card = insertNode(doc, selection, component('card'), {
      targetId: ids.slot,
      position: 'inside',
    }).nodeId
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second, card])
    const section = insertNode(doc, selection, component('section'), {
      targetId: ids.banner,
      position: 'before',
    }).nodeId
    expect(doc.getChildren('root')).toEqual([section, ids.banner, ids.section])
    expect(doc.getChildren(section)).toEqual([`${section}:content`])
  })

  it('places by the selection without a target: into its first slot that takes the type, else after it, else at the end of the root', () => {
    const { doc, ids, selection } = createDemoEdit()
    selectNodes(selection, [ids.banner, ids.section])
    const inside = insertNode(doc, selection, component('card'), null).nodeId
    expect(doc.getChildren(ids.slot)).toEqual([ids.first, ids.second, inside])
    selectNodes(selection, [ids.first])
    const after = insertNode(doc, selection, component('banner'), null).nodeId
    expect(doc.getChildren(ids.slot)).toEqual([
      ids.first,
      after,
      ids.second,
      inside,
    ])
    selectNodes(selection, [])
    const last = insertNode(doc, selection, component('container'), null).nodeId
    expect(doc.getChildren('root')).toEqual([ids.banner, ids.section, last])
  })

  it('refuses a place that takes no such component, an unknown type and a target that is gone, and changes nothing', () => {
    const { doc, ids, selection } = createDemoEdit()
    const after = { targetId: ids.first, position: 'after' } as const
    const refused = (type: string, target: typeof after | null) =>
      refusal(() => insertNode(doc, selection, component(type), target))
    expect(refused('section', after)).toBe('rejected')
    selectNodes(selection, [ids.first])
    expect(refused('section', null)).toBe('rejected')
    expect(refused('missing', after)).toBe('not_found')
    doc.deleteNode(ids.first)
    doc.undoManager.clear()
    expect(refused('card', after)).toBe('not_found')
    expect(doc.getChildren(ids.slot)).toEqual([ids.second])
    expect(doc.undoManager.canUndo()).toBe(false)
  })

  it('refuses at a target what a document with a restricted root offers nowhere', () => {
    const { doc, ids } = restricted('section')
    const beside = { targetId: ids.slide, position: 'before' } as const
    expect(
      refusal(() =>
        insertNode(doc, createSelectionStore(), component('slide'), beside),
      ),
    ).toBe('rejected')
    expect(doc.getChildren(`${ids.slider}:slides`)).toEqual([ids.slide])
  })
})

describe('insertNode with a symbol', () => {
  it('adds a named node that shows the symbol as one undo step and selects it', () => {
    const { doc, ids, selection } = createDemoEdit()
    const { nodeId } = insertNode(doc, selection, footer, {
      targetId: ids.section,
      position: 'after',
    })
    expect(doc.getChildren('root')).toEqual([ids.banner, ids.section, nodeId])
    expect(doc.getSymbolRefId(nodeId)).toBe(footer.symbolId)
    expect(doc.getNodeName(nodeId)).toBe('Footer')
    expect(selection.getState().nodeIds).toEqual([nodeId])
    expect(stepHistory(doc, 'undo')).toEqual({ ran: true })
    expect(doc.getChildren('root')).toEqual([ids.banner, ids.section])
    expect(stepHistory(doc, 'undo')).toEqual({ ran: false })
  })

  it('goes at the end of the root without a selection', () => {
    const { doc, selection } = createDemoEdit()
    const { nodeId } = insertNode(doc, selection, footer, null)
    expect(doc.getChildren('root').at(-1)).toBe(nodeId)
  })

  it('is refused by a slot for certain components and by the symbol itself', () => {
    const { doc, ids, selection } = createDemoEdit()
    const inSlot = { targetId: ids.slot, position: 'inside' } as const
    expect(insertRule(doc, footer)(inSlot)).toBe(false)
    expect(refusal(() => insertNode(doc, selection, footer, inSlot))).toBe(
      'rejected',
    )
    const itself = { ...footer, symbolId: doc.documentId }
    expect(insertTargets(doc, itself)).toEqual([])
    expect(refusal(() => insertNode(doc, selection, itself, null))).toBe(
      'rejected',
    )
  })
})

describe('insertOptions', () => {
  it('lists the components that fit a target in the order the site lists them', async () => {
    const { doc, ids } = createDemoEdit()
    const options = await insertOptions(doc, [], {
      targetId: ids.slot,
      position: 'inside',
    })
    expect(options).toEqual([
      {
        type: 'banner',
        label: 'Banner',
        category: null,
        icon: { svg: expect.stringContaining('lucide-megaphone') },
        disabled: false,
      },
      {
        type: 'card',
        label: 'Card',
        category: null,
        icon: null,
        disabled: false,
      },
    ])
  })

  it('lists every component without a target, disabled where the selection places none', async () => {
    const { doc, ids } = createDemoEdit()
    const enabled = async (selected: string[]) =>
      (await insertOptions(doc, selected, null))
        .filter((option) => !option.disabled)
        .map((option) => option.type)
    expect(await enabled([])).toEqual(Object.keys(demoSchemas))
    expect(await enabled([ids.first])).toEqual(['banner', 'card'])
    expect(await enabled([ids.section])).toEqual(Object.keys(demoSchemas))
    expect(await insertOptions(doc, [ids.first], null)).toHaveLength(
      Object.keys(demoSchemas).length,
    )
  })

  it('lists only what a document with a restricted root can hold', async () => {
    const { doc, ids } = restricted('slider')
    expect(await insertOptions(doc, [], null)).toEqual([
      {
        type: 'slide',
        label: 'Slide',
        category: null,
        icon: null,
        disabled: true,
      },
      {
        type: 'slider',
        label: 'Slider',
        category: 'Media',
        icon: null,
        disabled: false,
      },
    ])
    const beside = { targetId: ids.slide, position: 'before' } as const
    expect(
      (await insertOptions(doc, [], beside)).map(({ type }) => type),
    ).toEqual(['slide'])
    expect(await insertOptions(restricted('section').doc, [], beside)).toEqual(
      [],
    )
  })
})

describe('insertTargets', () => {
  it('lists the root first, then every row that takes the component in document order', () => {
    const { doc, ids } = createDemoEdit()
    const beside = (targetId: string) => [
      { targetId, position: 'before' },
      { targetId, position: 'after' },
    ]
    expect(insertTargets(doc, component('card'))).toEqual([
      { targetId: 'root', position: 'inside' },
      ...beside(ids.banner),
      { targetId: ids.section, position: 'before' },
      { targetId: ids.section, position: 'inside' },
      { targetId: ids.section, position: 'after' },
      { targetId: ids.slot, position: 'inside' },
      ...beside(ids.first),
      ...beside(ids.second),
    ])
    expect(insertTargets(doc, component('section'))).toEqual([
      { targetId: 'root', position: 'inside' },
      ...beside(ids.banner),
      ...beside(ids.section),
    ])
  })

  it('lists nothing for a component the document cannot hold or the site lacks', () => {
    expect(
      insertTargets(restricted('section').doc, component('slide')),
    ).toEqual([])
    expect(insertTargets(createDemoEdit().doc, component('nope'))).toEqual([])
  })

  it('takes a component where node.insert adds it', () => {
    const { doc, ids, selection } = createDemoEdit()
    const takes = insertRule(doc, component('section'))
    const inSlot = { targetId: ids.slot, position: 'inside' } as const
    expect(takes(inSlot)).toBe(false)
    expect(
      refusal(() => insertNode(doc, selection, component('section'), inSlot)),
    ).toBe('rejected')
    for (const target of insertTargets(doc, component('section'))) {
      expect(takes(target)).toBe(true)
    }
    expect(
      insertRule(restricted('section').doc, component('slide'))(inSlot),
    ).toBe(false)
  })
})

describe('insertPlaces', () => {
  it('offers before, after and inside each slot of one component', () => {
    const { doc, ids } = createDemoEdit()
    expect(insertPlaces(doc, [ids.section])).toEqual([
      {
        target: { targetId: ids.section, position: 'before' },
        slot: null,
        disabled: false,
      },
      {
        target: { targetId: ids.section, position: 'after' },
        slot: null,
        disabled: false,
      },
      {
        target: { targetId: ids.slot, position: 'inside' },
        slot: 'Content',
        disabled: false,
      },
    ])
    expect(insertPlaces(doc, [ids.first]).map((place) => place.slot)).toEqual([
      null,
      null,
    ])
    expect(insertPlaces(doc, [])).toEqual([])
    expect(insertPlaces(doc, [ids.first, ids.second])).toEqual([])
  })

  it('disables the places no component the document can hold fits', () => {
    const { doc, ids } = restricted('section')
    expect(
      insertPlaces(doc, [ids.slide]).map((place) => place.disabled),
    ).toEqual([true, true])
    expect(
      insertPlaces(doc, [ids.slider]).map((place) => place.disabled),
    ).toEqual([false, false, true])
    expect(insertsAfter(doc, ids.slide)).toBe(false)
    expect(insertsAfter(doc, ids.slider)).toBe(true)
  })
})
