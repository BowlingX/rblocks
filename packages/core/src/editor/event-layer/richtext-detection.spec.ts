import { describe, expect, it } from 'vitest'

import type { ElementHit } from '../utils.js'

import { getRichTextAtPoint } from './richtext-detection.js'

function buildHit(
  html: string,
  {
    targetSelector = '[data-richtext-field]',
    iframeRect = new DOMRect(0, 0, 100, 100),
    iframeX = 10,
    iframeY = 10,
    scale = 1,
  }: {
    targetSelector?: string
    iframeRect?: DOMRect
    iframeX?: number
    iframeY?: number
    scale?: number
  } = {},
) {
  const iframeDoc = document.implementation.createHTMLDocument()
  iframeDoc.body.innerHTML = html
  const target = iframeDoc.querySelector<HTMLElement>(targetSelector)!

  const iframeEl = {
    contentWindow: { document: iframeDoc },
  } as unknown as HTMLIFrameElement

  const hit: ElementHit = {
    iframeId: 'if1',
    iframe: iframeEl,
    iframeRect,
    iframeX,
    iframeY,
    scale,
    target,
  }

  return { hit, iframeDoc }
}

describe('getRichTextAtPoint', () => {
  it('resolves a richtext field that is not inside a symbol', () => {
    const { hit } = buildHit(
      `<div data-node-id="n1"><span data-richtext-field="content">hi</span></div>`,
    )
    expect(getRichTextAtPoint(hit)).toMatchObject({
      iframeId: 'if1',
      nodeId: 'n1',
      fieldPath: 'content',
    })
  })

  it('returns null for a richtext field inside an embedded symbol', () => {
    const { hit } = buildHit(
      `<div data-symbol-ref="sym-a"><div data-node-id="n1"><span data-richtext-field="content">hi</span></div></div>`,
    )
    expect(getRichTextAtPoint(hit)).toBeNull()
  })

  it('resolves via the in-node fallback when the target is not inside the field', () => {
    const { hit, iframeDoc } = buildHit(
      `<div data-node-id="n1"><span data-richtext-field="content">hi</span></div>`,
      { targetSelector: '[data-node-id]' },
    )
    const field = iframeDoc.querySelector<HTMLElement>('[data-richtext-field]')!
    field.getBoundingClientRect = () => new DOMRect(0, 0, 50, 30)

    expect(getRichTextAtPoint(hit)).toMatchObject({
      nodeId: 'n1',
      fieldPath: 'content',
    })
  })

  it('scales the local rect into screen coordinates', () => {
    const { hit, iframeDoc } = buildHit(
      `<div data-node-id="n1"><span data-richtext-field="content">hi</span></div>`,
      { iframeRect: new DOMRect(100, 50, 200, 200), scale: 2 },
    )
    const field = iframeDoc.querySelector<HTMLElement>('[data-richtext-field]')!
    field.getBoundingClientRect = () => new DOMRect(5, 7, 20, 10)

    expect(getRichTextAtPoint(hit)).toMatchObject({
      screenRect: { top: 64, left: 110, width: 40, height: 20 },
    })
  })
})
