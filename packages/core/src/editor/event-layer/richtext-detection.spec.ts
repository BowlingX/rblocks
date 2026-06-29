import type { RefObject } from 'react'

import { describe, expect, it } from 'vitest'

import type { RegisteredIframe } from '../store.js'

import { getRichTextAtPoint } from './richtext-detection.js'

function buildHitTest(html: string) {
  const iframeDoc = document.implementation.createHTMLDocument()
  iframeDoc.body.innerHTML = html
  const field = iframeDoc.querySelector<HTMLElement>('[data-richtext-field]')!
  iframeDoc.elementFromPoint = () => field

  const iframeEl = {
    contentWindow: { document: iframeDoc },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
  } as unknown as HTMLIFrameElement

  const iframes = new Map<string, RegisteredIframe>([
    ['if1', { id: 'if1', iframeRef: { current: iframeEl } }],
  ])
  const transformedElementRef: RefObject<HTMLElement | null> = { current: null }

  return () => getRichTextAtPoint(transformedElementRef, iframes, 'if1', 10, 10)
}

describe('getRichTextAtPoint', () => {
  it('resolves a richtext field that is not inside a symbol', () => {
    const hit = buildHitTest(
      `<div data-node-id="n1"><span data-richtext-field="content">hi</span></div>`,
    )
    expect(hit()).toMatchObject({ nodeId: 'n1', fieldPath: 'content' })
  })

  it('returns null for a richtext field inside an embedded symbol', () => {
    const hit = buildHitTest(
      `<div data-symbol-ref="sym-a"><div data-node-id="n1"><span data-richtext-field="content">hi</span></div></div>`,
    )
    expect(hit()).toBeNull()
  })
})
