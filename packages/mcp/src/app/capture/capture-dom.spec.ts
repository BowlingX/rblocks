import { domToCanvas } from 'modern-screenshot'
import { expect, it, vi } from 'vitest'

import { MAX_IMAGE_BASE64 } from '#tools/render/image-limit.js'

import { captureNode } from './capture-dom.js'

vi.mock('modern-screenshot', () => ({ domToCanvas: vi.fn() }))

const node = {
  offsetWidth: 800,
  offsetHeight: 600,
  ownerDocument: {
    fonts: { ready: Promise.resolve() },
    defaultView: null,
    body: {},
  },
} as unknown as HTMLElement

const redrawn: HTMLCanvasElement[] = []

function oversizedCanvas() {
  return {
    width: 800,
    height: 600,
    ownerDocument: {
      createElement: () => {
        const canvas = oversizedCanvas()
        redrawn.push(canvas)
        return canvas
      },
    },
    getContext: () => ({ drawImage: () => {} }),
    toBlob: (done: BlobCallback) =>
      done(new Blob([new Uint8Array(MAX_IMAGE_BASE64)])),
  } as unknown as HTMLCanvasElement
}

it('redraws an oversized capture smaller once, then gives up', async () => {
  vi.mocked(domToCanvas).mockResolvedValue(oversizedCanvas())

  await expect(captureNode(node)).rejects.toThrow('too large')
  expect(domToCanvas).toHaveBeenCalledTimes(1)
  expect(redrawn).toMatchObject([{ width: 623, height: 467 }])
})
