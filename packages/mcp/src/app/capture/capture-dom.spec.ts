import { domToBlob } from 'modern-screenshot'
import { expect, it, vi } from 'vitest'

import { MAX_IMAGE_BASE64 } from '#tools/render/image-limit.js'

import { captureNode } from './capture-dom.js'

vi.mock('modern-screenshot', () => ({ domToBlob: vi.fn() }))

const node = {
  offsetWidth: 800,
  offsetHeight: 600,
  ownerDocument: {
    fonts: { ready: Promise.resolve() },
    defaultView: null,
    body: {},
  },
} as unknown as HTMLElement

it('redraws an oversized capture smaller once, then gives up', async () => {
  vi.mocked(domToBlob).mockResolvedValue(
    new Blob([new Uint8Array(MAX_IMAGE_BASE64)]),
  )

  await expect(captureNode(node)).rejects.toThrow('too large')
  const calls = vi.mocked(domToBlob).mock.calls as unknown as [
    Node,
    { scale: number },
  ][]
  expect(calls.map(([, options]) => options.scale)).toEqual([
    1,
    expect.closeTo(Math.sqrt(3 / 4) * 0.9, 3),
  ])
})
