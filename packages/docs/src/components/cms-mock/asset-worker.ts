import { http, HttpResponse } from 'msw'
import { setupWorker } from 'msw/browser'

import { basePath } from '@/lib/site'

import { demoImageSvg, findDemoImage } from './demo-assets'

function demoImageResponse({ params }: { params: { id: string } }) {
  const image = findDemoImage(params.id)
  if (!image) return new HttpResponse(null, { status: 404 })
  return HttpResponse.text(demoImageSvg(image), {
    headers: { 'Content-Type': 'image/svg+xml' },
  })
}

let started: Promise<unknown> | undefined

export function startAssetWorker() {
  started ??= setupWorker(
    http.get('*/api/assets/:id/proxy', demoImageResponse),
    http.get('*/api/assets/:id/proxy/*', demoImageResponse),
  ).start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${basePath}/mockServiceWorker.js` },
  })
  return started
}
