import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import type { RegisteredIframe } from '#editor/store.js'

import { createPageDocument } from '#cms'

import type { MeasuredEditingTarget } from './measure-editing-targets.js'
import type { HeldEditingTarget } from './use-held-editing-targets.js'

import {
  measureEditingTargets,
  reuseMeasuredTargets,
} from './measure-editing-targets.js'

function measured(key: string, top: number): MeasuredEditingTarget {
  return {
    held: { key, name: 'Agent', color: '#123456', node: key, parallel: false },
    iframeId: 'frame',
    rect: { top, left: 0, width: 100, height: 20 },
  }
}

describe('reuseMeasuredTargets', () => {
  it('returns the previous array when nothing changed', () => {
    const prev = [measured('a', 10), measured('b', 40)]
    const next = [measured('a', 10), measured('b', 40)]

    expect(reuseMeasuredTargets(prev, next)).toBe(prev)
  })

  it('keeps the identity of unchanged entries when another changes', () => {
    const prev = [measured('a', 10), measured('b', 40)]
    const next = [measured('a', 10), measured('b', 55)]

    const result = reuseMeasuredTargets(prev, next)
    expect(result).not.toBe(prev)
    expect(result[0]).toBe(prev[0])
    expect(result[1]).toBe(next[1])
  })

  it('keeps surviving identities when an entry is removed', () => {
    const prev = [measured('a', 10), measured('b', 40)]
    const next = [measured('b', 40)]

    const result = reuseMeasuredTargets(prev, next)
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(prev[1])
  })

  it('adopts new entries as-is', () => {
    const prev = [measured('a', 10)]
    const next = [measured('a', 10), measured('b', 40)]

    const result = reuseMeasuredTargets(prev, next)
    expect(result[0]).toBe(prev[0])
    expect(result[1]).toBe(next[1])
  })
})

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
    const { iframeDoc, transformedElementRef, iframes } = createCanvas()
    addNode(iframeDoc, 'node-1')

    const measured = measureEditingTargets(
      transformedElementRef,
      iframes,
      null,
      [held('bad"]'), held('node-1')],
    )

    expect(measured.map((target) => target.held.node)).toEqual(['node-1'])
  })

  it('matches a field path literally instead of parsing it as selector syntax', () => {
    const { iframeDoc, transformedElementRef, iframes } = createCanvas()
    const node = addNode(iframeDoc, 'node-1')
    const field = iframeDoc.createElement('div')
    field.dataset['richtextField'] = 'bo"]dy'
    stubRect(field, 50)
    node.append(field)
    using doc = createPageDocument({ ydoc: new Y.Doc(), registry: {} })

    const measured = measureEditingTargets(
      transformedElementRef,
      iframes,
      doc,
      [held('node-1', 'bo"]dy')],
    )

    expect(measured).toHaveLength(1)
    expect(measured[0]!.rect.width).toBe(50)
  })
})
