import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import type { RegisteredIframe } from '#frame'

import { createPageDocument } from '#cms'

import type { HeldEditingTarget } from './use-held-editing-targets.js'

import { measureEditingTargets } from './measure-editing-targets.js'

function stubRect(element: Element, width: number) {
  const rect = {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: width,
    bottom: 20,
    width,
    height: 20,
  }
  Object.defineProperty(element, 'getBoundingClientRect', {
    value: () => ({ ...rect, toJSON: () => rect }),
  })
}

function createCanvas() {
  const iframe = document.createElement('iframe')
  const transformed = document.createElement('div')
  document.body.append(iframe, transformed)
  const iframes = new Map<string, RegisteredIframe>([
    ['frame', { id: 'frame', iframeRef: { current: iframe } }],
  ])
  return {
    iframeDoc: iframe.contentWindow!.document,
    transformedElementRef: { current: transformed },
    iframes,
  }
}

function addNode(iframeDoc: Document, nodeId: string) {
  const element = iframeDoc.createElement('div')
  element.dataset['nodeId'] = nodeId
  stubRect(element, 100)
  iframeDoc.body.append(element)
  return element
}

function held(node: string, path?: string): HeldEditingTarget {
  const base = {
    key: `${node}#${path ?? ''}`,
    name: 'Agent',
    color: '#123456',
    node,
    parallel: false,
  }
  return path === undefined ? base : { ...base, path }
}

describe('measureEditingTargets', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('survives a peer node id that breaks selector syntax and still measures the others', () => {
    const { iframeDoc, ...surface } = createCanvas()
    addNode(iframeDoc, 'node-1')

    const measured = measureEditingTargets(surface, null, [
      held('bad"]'),
      held('node-1'),
    ])

    expect(measured.map((target) => target.held.node)).toEqual(['node-1'])
  })

  it('matches a field path literally instead of parsing it as selector syntax', () => {
    const { iframeDoc, ...surface } = createCanvas()
    const node = addNode(iframeDoc, 'node-1')
    const field = iframeDoc.createElement('div')
    field.dataset['richtextField'] = 'bo"]dy'
    stubRect(field, 50)
    node.append(field)
    using doc = createPageDocument({ ydoc: new Y.Doc(), registry: {} })

    const measured = measureEditingTargets(surface, doc, [
      held('node-1', 'bo"]dy'),
    ])

    expect(measured).toHaveLength(1)
    expect(measured[0]!.rect.width).toBe(50)
  })
})
