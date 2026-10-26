import { IFrame } from '@rblocks/core/frame'
import { expect, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'
import { decodePng } from '#app/__fixtures__/decode-png.js'
import { captureNode } from '#app/capture/capture-dom.js'

import { nodeClip } from './frame-capture.js'

/** A node is cut out of the whole frame body, measured through its `display: contents` wrapper. */
const meta = preview.meta({
  title: 'Web/FrameCapture',
  parameters: { layout: 'fullscreen' },
  render: () => (
    <IFrame
      surface="component-preview"
      style={{ width: 300, height: 200, border: 0 }}
    >
      <div style={{ height: 50, background: 'rgb(255, 0, 0)' }} />
      <div data-node-id="n2" style={{ display: 'contents' }}>
        <div
          style={{
            marginLeft: 20,
            width: 80,
            height: 40,
            background: 'rgb(0, 0, 255)',
          }}
        />
      </div>
    </IFrame>
  ),
})

async function pixelAt(data: string, x: number, y: number) {
  const bitmap = await decodePng(data)
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  return Array.from(context.getImageData(x, y, 1, 1).data)
}

export const CropsNode = meta.story({
  play: async ({ canvasElement }) => {
    const body = await waitFor(() => {
      const found = canvasElement.querySelector('iframe')?.contentDocument?.body
      expect(found?.querySelector('[data-node-id="n2"]')).toBeTruthy()
      return found!
    })
    const image = await captureNode(body, nodeClip(body, 'n2'))
    expect([image.width, image.height]).toEqual([80, 40])
    expect(await pixelAt(image.data, 1, 1)).toEqual([0, 0, 255, 255])
    expect(await pixelAt(image.data, 78, 38)).toEqual([0, 0, 255, 255])
  },
})
