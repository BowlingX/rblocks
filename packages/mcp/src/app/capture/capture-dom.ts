import { domToBlob } from 'modern-screenshot'

import type { CapturedImage } from '#tools/render/target.js'

import { MAX_IMAGE_BASE64 } from '#tools/render/image-limit.js'

const MAX_HEIGHT = 4096

const RESOURCE_TIMEOUT_MS = 10_000

/** A region of the captured node, in its CSS pixels. */
interface CaptureClip {
  x: number
  y: number
  width: number
  height: number
}

function dataUrlOf(blob: Blob) {
  const { promise, resolve, reject } = Promise.withResolvers<string>()
  const reader = new FileReader()
  reader.addEventListener('load', () => resolve(String(reader.result)))
  reader.addEventListener('error', () => reject(reader.error))
  reader.readAsDataURL(blob)
  return promise
}

/** Asset URLs need the session cookie; `false` hands anything else to the default anonymous fetch. */
async function fetchWithCredentials(url: string) {
  const response = await fetch(url, {
    credentials: 'include',
    cache: 'force-cache',
    signal: AbortSignal.timeout(RESOURCE_TIMEOUT_MS),
  }).catch(() => null)
  return response?.ok ? dataUrlOf(await response.blob()) : false
}

function encodedLength(blob: Blob) {
  return Math.ceil(blob.size / 3) * 4
}

/** A capture over the submission limit is redrawn once at the scale that should fit it. */
async function fittingBlob(render: (scale: number) => Promise<Blob>) {
  const full = await render(1)
  const size = encodedLength(full)
  if (size <= MAX_IMAGE_BASE64) return { blob: full, scale: 1 }
  const scale = Math.sqrt(MAX_IMAGE_BASE64 / size) * 0.9
  const blob = await render(scale)
  if (encodedLength(blob) > MAX_IMAGE_BASE64) {
    throw new Error('The screenshot is too large to submit, even scaled down.')
  }
  return { blob, scale }
}

const scaled = (length: number, scale: number) =>
  Math.max(1, Math.floor(length * scale))

function wholeBox(node: HTMLElement) {
  return { x: 0, y: 0, width: node.offsetWidth, height: node.offsetHeight }
}

/** Renders the node at its own layout size, so the canvas zoom around the frame has no effect; only the `clip` window of it is drawn. */
export async function captureNode(
  node: HTMLElement,
  clip: CaptureClip = wholeBox(node),
): Promise<CapturedImage> {
  const doc = node.ownerDocument
  await doc.fonts.ready
  const height = Math.min(clip.height, MAX_HEIGHT)
  const { blob, scale } = await fittingBlob((pixelRatio) =>
    domToBlob(node, {
      width: clip.width,
      height,
      scale: pixelRatio,
      style: {
        margin: `${-clip.y}px 0 0 ${-clip.x}px`,
        width: `${node.offsetWidth}px`,
        height: `${node.offsetHeight}px`,
      },
      backgroundColor: doc.defaultView?.getComputedStyle(doc.body)
        .backgroundColor,
      timeout: RESOURCE_TIMEOUT_MS,
      fetchFn: fetchWithCredentials,
    }),
  )
  const url = await dataUrlOf(blob)
  return {
    data: url.slice(url.indexOf(',') + 1),
    mimeType: 'image/png',
    width: scaled(clip.width, scale),
    height: scaled(height, scale),
    cropped: clip.height > height,
  }
}
