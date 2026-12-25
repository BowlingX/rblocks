import { createPageDocument } from '@rblocks/core/cms'
import { outlineLabelText } from '@rblocks/core/internal/editor/node-label.js'
import { createIntl } from 'react-intl'
import { expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  createDemoDocument,
  createSymbolDocument,
  demoSchemas,
} from '#__fixtures__/demo-document.js'

import { observeOutline } from './observe-outline.js'
import { outlineIconKey, outlineIconSender } from './outline-icons.js'
import { outlineSnapshot } from './outline-snapshot.js'

const intl = createIntl({ locale: 'en' })

function snapshotOf(demo: Pick<ReturnType<typeof createDemoDocument>, 'doc'>) {
  return outlineSnapshot(demo.doc, (key) => outlineLabelText(key, intl))
}

it('lists every node depth first with its label and icon key', () => {
  const demo = createDemoDocument()
  const { ids } = demo
  expect(snapshotOf(demo)).toMatchObject([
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
})

it('names the document of the symbol a node shows', () => {
  const demo = createSymbolDocument()
  const symbolId = demo.doc.getSymbolRefId(demo.ids.symbolRef)
  expect(symbolId).toBeTruthy()
  expect(snapshotOf(demo)).toMatchObject([
    { id: demo.ids.symbolRef, kind: 'component', symbolId },
  ])
  expect(
    snapshotOf(createDemoDocument()).map((row) => row.symbolId),
  ).not.toContainEqual(expect.any(String))
})

it('sends the svg of each icon key once, and none for a tree icon that is no svg', async () => {
  const demo = createDemoDocument()
  const send = vi.fn()
  const sendIcons = outlineIconSender(
    demo.doc,
    send,
    new AbortController().signal,
  )
  await sendIcons(snapshotOf(demo))
  await sendIcons(snapshotOf(demo))
  expect(send).toHaveBeenCalledOnce()
  const [icons] = send.mock.calls[0]!
  expect(Object.keys(icons).toSorted()).toEqual([
    'component',
    'component:banner',
    'slot',
  ])
  expect(icons.slot.svg).toMatch(/^<svg /u)

  const textIcons = {
    ...demoSchemas,
    banner: { ...demoSchemas.banner, treeIcon: 'B' },
  }
  expect(outlineIconKey(textIcons, 'component', 'banner')).toBe(
    'component:banner',
  )
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: textIcons })
  doc.addNode('root', 'banner', { text: 'Text icon' })
  const silent = vi.fn()
  await outlineIconSender(
    doc,
    silent,
    new AbortController().signal,
  )(outlineSnapshot(doc, () => ''))
  expect(silent).not.toHaveBeenCalled()
})

it('sends no icons that finish rendering after the sender stopped', async () => {
  const demo = createDemoDocument()
  const send = vi.fn()
  const stopped = new AbortController()
  const sent = outlineIconSender(
    demo.doc,
    send,
    stopped.signal,
  )(snapshotOf(demo))
  stopped.abort()
  await sent
  expect(send).not.toHaveBeenCalled()
})

it('observes structure changes and label changes of any node until stopped', () => {
  const { doc, ids } = createDemoDocument()
  const onChange = vi.fn()
  const stop = observeOutline(doc, onChange)
  doc.updateNode(ids.banner, { text: 'Same label' })
  expect(onChange).not.toHaveBeenCalled()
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
