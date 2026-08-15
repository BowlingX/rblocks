import { useState } from 'react'

import {
  createPointerEvent,
  nextFrame,
} from '#ui/__fixtures__/pointer-events.js'

import type { ImageTransform, PixelSize } from './image-transform.js'

import { ImageEditor, type ImageEditorProps } from './image-editor.js'
import { DEFAULT_IMAGE_TRANSFORM } from './image-transform.js'

/** An asymmetric image at exactly `size`, so rotation and mirroring read clearly. */
export function testImage({ width, height }: PixelSize) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#1f3a5f"/>
  <rect width="${width / 2}" height="${height / 2}" fill="#e8c547"/>
  <circle cx="${width * 0.82}" cy="${height * 0.8}" r="${Math.min(width, height) * 0.15}" fill="#d64550"/>
  <text x="${width * 0.06}" y="${height * 0.4}" font-family="monospace" font-size="${height * 0.32}" fill="#ffffff">F</text>
</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const LANDSCAPE: PixelSize = { width: 4000, height: 3000 }

export const PORTRAIT: PixelSize = { width: 3000, height: 4000 }

const HARNESS_STYLE = { blockSize: 520, display: 'grid' } as const

/** The crop geometry as the controls report it, in display-space pixels. */
export function cropPixels(canvasElement: HTMLElement) {
  const read = (label: string) =>
    Number(
      canvasElement.querySelector<HTMLInputElement>(
        `input[aria-label="${label}"]`,
      )?.value,
    )
  return {
    x: read('Crop left edge'),
    y: read('Crop top edge'),
    width: read('Crop width'),
    height: read('Crop height'),
  }
}

export function frameRect(canvasElement: HTMLElement) {
  const frame = canvasElement.querySelector<HTMLElement>(
    '[data-testid="image-editor-frame"]',
  )
  if (!frame) throw new Error('image editor frame not mounted')
  return frame.getBoundingClientRect()
}

export async function dragBy(
  target: Element,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  target.dispatchEvent(createPointerEvent('pointerdown', from.x, from.y))
  await nextFrame()
  target.dispatchEvent(createPointerEvent('pointermove', to.x, to.y))
  await nextFrame()
  await nextFrame()
  target.dispatchEvent(createPointerEvent('pointerup', to.x, to.y))
  await nextFrame()
}

type HarnessProps = Omit<
  ImageEditorProps,
  'value' | 'onValueChange' | 'src' | 'intrinsicSize'
> & {
  initial?: ImageTransform
  intrinsicSize?: PixelSize
}

export function ImageEditorHarness({
  initial,
  intrinsicSize = LANDSCAPE,
  ...rest
}: HarnessProps) {
  const [value, setValue] = useState(initial ?? DEFAULT_IMAGE_TRANSFORM)
  return (
    <div style={HARNESS_STYLE}>
      <ImageEditor
        {...rest}
        src={testImage(intrinsicSize)}
        intrinsicSize={intrinsicSize}
        value={value}
        onValueChange={setValue}
      />
    </div>
  )
}
