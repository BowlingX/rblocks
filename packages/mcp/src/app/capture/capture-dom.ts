import { domToBlob } from 'modern-screenshot'

import type { CapturedImage } from '#tools/render/target.js'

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
  const blob = await domToBlob(node, {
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
  const url = await dataUrlOf(blob)
  return {
    data: url.slice(url.indexOf(',') + 1),
    mimeType: 'image/png',
    width: clip.width,
    height,
    cropped: clip.height > height,
  }
}
