import { createIntl } from 'react-intl'
import { expect, it, vi } from 'vitest'

import { createDemoDocument, demoSchemas } from '#__fixtures__/demo-document.js'

import { componentLabel, localizedLabel } from './node-label.js'
import { observeOutline } from './observe-outline.js'
import { outlineIcons } from './outline-icons.js'
import { outlineSnapshot } from './outline-snapshot.js'

const intl = createIntl({ locale: 'en' })

function snapshotOf(demo: ReturnType<typeof createDemoDocument>) {
  return outlineSnapshot(demo.doc, {
    label: (key) => localizedLabel(key, intl),
    icon: outlineIcons(demo.doc.registry),
  })
}

it('lists every node depth first with its label and icon, each icon once', () => {
  const demo = createDemoDocument()
  const { ids } = demo
  const { rows, icons } = snapshotOf(demo)
  expect(
    rows.map(({ id, parentId, kind, label, icon, order, canHaveChildren }) => ({
      id,
      parentId,
      kind,
      label,
      icon,
      order,
      canHaveChildren,
    })),
  ).toEqual([
    {
      id: ids.banner,
      parentId: 'root',
      kind: 'component',
      label: 'Banner',
      icon: 'component:banner',
      order: 0,
      canHaveChildren: false,
    },
    {
      id: ids.section,
      parentId: 'root',
      kind: 'component',
      label: 'Section',
      icon: 'component',
      order: 1,
      canHaveChildren: true,
    },
    {
      id: ids.slot,
      parentId: ids.section,
      kind: 'slot',
      label: 'Slot: "content"',
      icon: 'slot',
      order: 0,
      canHaveChildren: true,
    },
    {
      id: ids.first,
      parentId: ids.slot,
      kind: 'component',
      label: 'First card',
      icon: 'component',
      order: 0,
      canHaveChildren: false,
    },
    {
      id: ids.second,
      parentId: ids.slot,
      kind: 'component',
      label: 'Second card',
      icon: 'component',
      order: 1,
      canHaveChildren: false,
    },
  ])
  expect(Object.keys(icons).toSorted()).toEqual([
    'component',
    'component:banner',
    'slot',
  ])
  expect(icons['slot']?.svg).toMatch(/^<svg /u)
})

it('serializes each icon once and has no graphic for tree icons that are no svg', () => {
  const demo = createDemoDocument()
  const icon = outlineIcons(demo.doc.registry)
  expect(icon('slot', '$slot').graphic).toBe(icon('slot', '$slot').graphic)
  const textIcons = outlineIcons({
    banner: { ...demoSchemas.banner, treeIcon: 'B' },
  })
  expect(textIcons('component', 'banner')).toEqual({
    key: 'component:banner',
    graphic: null,
  })
  const { rows, icons } = outlineSnapshot(demo.doc, {
    label: () => '',
    icon: (kind) => ({ key: kind, graphic: null }),
  })
  expect(rows.every((row) => row.icon === null)).toBe(true)
  expect(icons).toEqual({})
})

it('labels components by name, else by their schema label, and symbols by placeholder', () => {
  const { doc, ids } = createDemoDocument()
  expect(componentLabel(doc, intl, ids.first)).toBe('First card')
  expect(componentLabel(doc, intl, ids.banner)).toBe('Banner')
  expect(localizedLabel({ kind: 'symbol' }, intl)).toBe('Symbol')
})

it('observes structure changes and changes of any node until stopped', () => {
  const { doc, ids } = createDemoDocument()
  const onChange = vi.fn()
  const stop = observeOutline(doc, onChange)
  doc.setNodeName(ids.second, 'Renamed')
  expect(onChange).toHaveBeenCalled()
  onChange.mockClear()
  const added = doc.addNode(ids.slot, 'card', { label: 'Third' })
  expect(onChange).toHaveBeenCalled()
  onChange.mockClear()
  doc.setNodeName(added, 'Third card')
  expect(onChange).toHaveBeenCalled()
  doc.deleteNode(added)
  onChange.mockClear()
  stop()
  doc.setNodeName(ids.first, 'Silent')
  doc.addNode(ids.slot, 'card', { label: 'Fourth' })
  expect(onChange).not.toHaveBeenCalled()
})
