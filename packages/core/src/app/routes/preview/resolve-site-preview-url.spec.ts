import { createIntl, createIntlCache } from 'react-intl'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { AppAuthClient } from '#app/auth/client.jsx'

import { previewTargetHref } from './preview-target-href.js'
import {
  exitSitePreview,
  livePreviewHref,
  resolveSitePreviewUrl,
  startSitePreview,
} from './resolve-site-preview-url.js'

vi.mock('./preview-target-href.js')

const site = window.location.origin
const fetchToken = vi.fn<AppAuthClient['$fetch']>()
const post = vi.fn<typeof fetch>()
const options = {
  previewUrl: `${site}/api/rblocks/preview`,
  source: { endpoint: 'https://backend.test/api/graphql' },
  auth: { $fetch: fetchToken as AppAuthClient['$fetch'] },
  intl: createIntl({ locale: 'en' }, createIntlCache()),
  resolveDocumentHref: vi.fn(() => '/custom-page'),
}
const target = { documentId: 'page' }
const context = { at: '2031-12-24T12:00:00Z', variants: ['variant'] }
const sent = () => Object.fromEntries(post.mock.calls[0]![1]!.body as FormData)

beforeEach(() => {
  fetchToken
    .mockReset()
    .mockResolvedValue({ data: { token: 'credential' }, error: null })
  vi.mocked(previewTargetHref)
    .mockReset()
    .mockResolvedValue('/page?lang=de#section')
  post
    .mockReset()
    .mockImplementation(async (_url, init = {}) =>
      Response.json({ next: (init.body as FormData).get('next') }),
    )
  vi.stubGlobal('fetch', post)
})

afterEach(() => vi.unstubAllGlobals())

it('starts draft preview with a same-origin POST carrying the token and selected context', async () => {
  expect(await resolveSitePreviewUrl(options, target, false, context)).toBe(
    `${site}/page?lang=de#section`,
  )
  expect(previewTargetHref).toHaveBeenCalledExactlyOnceWith(
    options.source,
    target,
    false,
    context,
    options.resolveDocumentHref,
  )
  expect(fetchToken).toHaveBeenCalledExactlyOnceWith('/preview-token', {
    method: 'POST',
    body: { site },
  })
  expect(post).toHaveBeenCalledExactlyOnceWith(
    options.previewUrl,
    expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
    }),
  )
  expect(sent()).toEqual({
    action: 'start',
    accessToken: 'credential',
    next: '/page?lang=de#section',
    at: context.at,
    variant: 'variant',
  })
})

it('exits preview for live without a token or draft overrides', async () => {
  await resolveSitePreviewUrl(options, target, true, context)
  expect(fetchToken).not.toHaveBeenCalled()
  expect(sent()).toEqual({ action: 'exit', next: '/page?lang=de#section' })
})

it.each([null, 'https://other.test/page', '//other.test/page'])(
  'rejects an unavailable or foreign destination: %s',
  async (href) => {
    vi.mocked(previewTargetHref).mockResolvedValue(href)
    await expect(resolveSitePreviewUrl(options, target, false)).rejects.toThrow(
      href
        ? 'The page URL must belong to the preview site.'
        : 'This item has no page',
    )
    expect(post).not.toHaveBeenCalled()
  },
)

it('fails closed when the editor runs on another origin than the preview site', async () => {
  await expect(
    resolveSitePreviewUrl(
      { ...options, previewUrl: 'https://site.test/api/rblocks/preview' },
      target,
      false,
    ),
  ).rejects.toThrow('Open the editor on the site’s address')
  expect(fetchToken).not.toHaveBeenCalled()
  expect(post).not.toHaveBeenCalled()
})

it('reports a refused token or preview start', async () => {
  fetchToken.mockResolvedValueOnce({
    data: null,
    error: { message: 'denied', status: 401, statusText: 'Unauthorized' },
  })
  await expect(resolveSitePreviewUrl(options, target, false)).rejects.toThrow(
    'Could not authorize preview',
  )
  expect(post).not.toHaveBeenCalled()
  post.mockResolvedValueOnce(new Response(null, { status: 401 }))
  await expect(resolveSitePreviewUrl(options, target, false)).rejects.toThrow(
    'Could not authorize preview',
  )
  post.mockResolvedValueOnce(Response.json({ next: '//other.test' }))
  await expect(resolveSitePreviewUrl(options, target, true)).rejects.toThrow(
    'The site could not open the preview.',
  )
})

it('starts draft preview with a token from any source', async () => {
  const previewToken = vi.fn(async () => 'minted')
  expect(
    await startSitePreview({ ...options, previewToken }, target, context),
  ).toBe(`${site}/page?lang=de#section`)
  expect(previewToken).toHaveBeenCalledExactlyOnceWith(site)
  expect(fetchToken).not.toHaveBeenCalled()
  expect(sent()).toMatchObject({ action: 'start', accessToken: 'minted' })
})

it('answers the live page on the site without asking it', async () => {
  expect(await livePreviewHref(options, target, context)).toBe(
    `${site}/page?lang=de#section`,
  )
  expect(previewTargetHref).toHaveBeenCalledWith(
    options.source,
    target,
    true,
    context,
    options.resolveDocumentHref,
  )
  expect(post).not.toHaveBeenCalled()
})

it('exits draft preview to the home page unless told another', async () => {
  expect(await exitSitePreview(options)).toBe(`${site}/`)
  expect(sent()).toEqual({ action: 'exit', next: '/' })
})
