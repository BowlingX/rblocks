import type { Rotation } from '@rblocks/core/internal/ui/image-editor/image-transform.js'

import {
  type ImgproxyOptions,
  PROXY_CLEAN_PARAM,
  assetWatermarkSetting,
  parseImgproxyOptions,
  placementWatermark,
  readWatermarkPlacement,
} from '@rblocks/core/cms/assets'
import { setupWorker } from 'msw/browser'
import { http, HttpResponse, type HttpResponseResolver } from 'msw/http'

import { basePath } from '@/lib/site'

import {
  DEMO_WATERMARK_CONFIG,
  type DemoImage,
  type DemoRendition,
  demoImageSvg,
  findDemoImage,
} from './demo-assets'

function watermarkOf(image: DemoImage, url: URL, options: ImgproxyOptions) {
  if (url.searchParams.has(PROXY_CLEAN_PARAM)) return null
  const setting = assetWatermarkSetting(DEMO_WATERMARK_CONFIG, image)
  return (
    placementWatermark(setting, readWatermarkPlacement(options))?.position ??
    null
  )
}

function args(options: ImgproxyOptions, name: string) {
  return options.get(name)?.split(':').slice(1) ?? []
}

function cropOf(options: ImgproxyOptions) {
  if (!options.has('c')) return null
  const [width, height, , x = 0.5, y = 0.5] = args(options, 'c').map(Number)
  return { width: width || 1, height: height || 1, center: { x, y } }
}

function aspectOf(options: ImgproxyOptions) {
  const [type, ...size] = args(options, 'rs')
  if (type !== 'fill') return null
  const [width, height] = size.map(Number)
  return width && height ? width / height : null
}

function focusOf(options: ImgproxyOptions) {
  const [gravity, x, y] = args(options, 'g')
  return gravity === 'fp' ? { x: Number(x), y: Number(y) } : undefined
}

function renditionOf(options: ImgproxyOptions): DemoRendition {
  const [flipH, flipV] = args(options, 'fl')
  return {
    crop: cropOf(options),
    rotate: Number(args(options, 'rot')[0] ?? 0) as Rotation,
    flipH: flipH === '1',
    flipV: flipV === '1',
    aspect: aspectOf(options),
    focus: focusOf(options),
  }
}

const demoImageResponse: HttpResponseResolver<{ id: string }> = ({
  params,
  request,
}) => {
  const image = findDemoImage(params.id)
  if (!image) return new HttpResponse(null, { status: 404 })
  const url = new URL(request.url)
  const options = parseImgproxyOptions(
    decodeURIComponent(url.pathname.split('/proxy/')[1] ?? ''),
  )
  if (!options) return new HttpResponse(null, { status: 400 })
  const svg = demoImageSvg(image, {
    ...renditionOf(options),
    watermark: watermarkOf(image, url, options),
  })
  return HttpResponse.text(svg, {
    headers: { 'Content-Type': 'image/svg+xml' },
  })
}

/** Loads the page again, once, when the worker does not control it, as happens when it was unregistering while the page registered it. */
function takeControl(workerUrl: string) {
  const { serviceWorker } = navigator
  const reloaded = `${workerUrl} ${window.location.pathname}`
  if (
    serviceWorker.controller?.scriptURL.endsWith(workerUrl) ||
    sessionStorage.getItem(reloaded)
  ) {
    sessionStorage.removeItem(reloaded)
    return
  }
  sessionStorage.setItem(reloaded, 'true')
  window.location.reload()
  return new Promise<never>(() => {})
}

let started: Promise<unknown> | undefined

/** Each scope has a worker address of its own, because msw finds its registration by that address. */
export function startAssetWorker(scope = '/') {
  const url = `${basePath}/mockServiceWorker.js?scope=${scope}`
  started ??= setupWorker(
    http.get('*/api/assets/:id/proxy', demoImageResponse),
    http.get('*/api/assets/:id/proxy/*', demoImageResponse),
  )
    .start({
      onUnhandledFrame: 'bypass',
      quiet: true,
      serviceWorker: { url, options: { scope: `${basePath}${scope}` } },
    })
    .then(() => takeControl(url))
  return started
}
