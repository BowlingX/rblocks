import { domToCanvas } from 'modern-screenshot'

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

function pngOf(canvas: HTMLCanvasElement) {
  const { promise, resolve, reject } = Promise.withResolvers<Blob>()
  canvas.toBlob((blob) => {
    if (blob) resolve(blob)
    else reject(new Error('The screenshot could not be encoded.'))
  }, 'image/png')
  return promise
}

interface Size {
  width: number
  height: number
}

function resized(source: HTMLCanvasElement, { width, height }: Size) {
  const canvas = source.ownerDocument.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) {
    context.imageSmoothingQuality = 'high'
    context.drawImage(source, 0, 0, width, height)
  }
  return canvas
}

/** A capture over the submission limit is redrawn once at the scale that should fit it. */
async function fittingBlob(
  canvas: HTMLCanvasElement,
  sizeAt: (scale: number) => Size,
) {
  const full = await pngOf(canvas)
  const size = encodedLength(full)
  if (size <= MAX_IMAGE_BASE64) return { blob: full, scale: 1 }
  const scale = Math.sqrt(MAX_IMAGE_BASE64 / size) * 0.9
  const blob = await pngOf(resized(canvas, sizeAt(scale)))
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
  const canvas = await domToCanvas(node, {
    width: clip.width,
    height,
    style: {
      margin: `${-clip.y}px 0 0 ${-clip.x}px`,
      width: `${node.offsetWidth}px`,
      height: `${node.offsetHeight}px`,
    },
    backgroundColor: doc.defaultView?.getComputedStyle(doc.body)
      .backgroundColor,
    timeout: RESOURCE_TIMEOUT_MS,
    fetchFn: fetchWithCredentials,
  })
  const sizeAt = (scale: number) => ({
    width: scaled(clip.width, scale),
    height: scaled(height, scale),
  })
  const { blob, scale } = await fittingBlob(canvas, sizeAt)
  const url = await dataUrlOf(blob)
  return {
    data: url.slice(url.indexOf(',') + 1),
    mimeType: 'image/png',
    ...sizeAt(scale),
    cropped: clip.height > height,
  }
}
