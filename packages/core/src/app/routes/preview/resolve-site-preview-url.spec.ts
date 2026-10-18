import { createIntl, createIntlCache } from 'react-intl'
import { beforeEach, expect, it, vi } from 'vitest'

import type { AppAuthClient } from '#app/auth/client.jsx'

import { previewTargetHref } from './preview-target-href.js'
import { resolveSitePreviewUrl } from './resolve-site-preview-url.js'

vi.mock('./preview-target-href.js')

const fetchToken = vi.fn<AppAuthClient['$fetch']>()
const options = {
  previewUrl: 'https://site.test/api/rblocks/preview',
  source: { endpoint: 'https://backend.test/api/graphql' },
  auth: { $fetch: fetchToken as AppAuthClient['$fetch'] },
  intl: createIntl({ locale: 'en' }, createIntlCache()),
  resolveDocumentHref: vi.fn(() => '/custom-page'),
}
const target = { documentId: 'page' }

beforeEach(() => {
  fetchToken
    .mockReset()
    .mockResolvedValue({ data: { token: 'credential' }, error: null })
  vi.mocked(previewTargetHref)
    .mockReset()
    .mockResolvedValue('/page?lang=de#section')
})

it('authorizes the destination site and carries the selected draft context', async () => {
  const context = { at: '2031-12-24T12:00:00Z', variants: ['variant'] }
  const url = new URL(
    await resolveSitePreviewUrl(options, target, false, context),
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
    body: { site: 'https://site.test' },
  })
  expect(Object.fromEntries(url.searchParams)).toEqual({
    next: '/page?lang=de#section',
    accessToken: 'credential',
    at: context.at,
    variant: 'variant',
  })
})

it('opens live without draft date or variant overrides', async () => {
  const url = new URL(
    await resolveSitePreviewUrl(options, target, true, {
      at: '2031-12-24T12:00:00Z',
      variants: ['variant'],
    }),
  )
  expect(Object.fromEntries(url.searchParams)).toEqual({
    next: '/page?lang=de#section',
    accessToken: 'credential',
    source: 'live',
  })
})

it.each([null, 'https://other.test/page', '//other.test/page'])(
  'rejects an unavailable or foreign destination before requesting a token: %s',
  async (href) => {
    vi.mocked(previewTargetHref).mockResolvedValue(href)
    await expect(resolveSitePreviewUrl(options, target, false)).rejects.toThrow(
      href
        ? 'The page URL must belong to the preview site.'
        : 'This item has no page',
    )
    expect(fetchToken).not.toHaveBeenCalled()
  },
)

it('fails authorization without creating a credential URL', async () => {
  fetchToken.mockResolvedValue({
    data: null,
    error: { message: 'denied', status: 401, statusText: 'Unauthorized' },
  })
  await expect(resolveSitePreviewUrl(options, target, false)).rejects.toThrow(
    'Could not authorize preview',
  )
})
