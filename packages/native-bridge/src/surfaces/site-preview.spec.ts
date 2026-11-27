import {
  exitSitePreview,
  livePreviewHref,
  resolveSitePreviewUrl,
} from '@rblocks/core/internal/app/routes/preview/resolve-site-preview-url.js'
import { defineCollection, field } from '@rblocks/core/schema'
import { createIntl } from 'react-intl'
import { beforeEach, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { createSitePreview } from './site-preview.js'

vi.mock('@rblocks/core/internal/app/routes/preview/resolve-site-preview-url.js')

const trips = defineCollection({
  name: 'trips',
  titleField: 'title',
  fields: z.object({ title: field.string() }),
})

const options = {
  previewUrl: 'https://site.test/api/rblocks/preview',
  source: { endpoint: 'https://backend.test/api/graphql' },
  auth: { $fetch: vi.fn() },
  intl: createIntl({ locale: 'en' }),
}

const preview = createSitePreview({ ...options, collections: { trips } })

beforeEach(() => {
  vi.mocked(resolveSitePreviewUrl).mockReset().mockResolvedValue('draft')
  vi.mocked(livePreviewHref).mockReset().mockResolvedValue('live')
  vi.mocked(exitSitePreview).mockReset().mockResolvedValue('https://site.test/')
})

it('starts draft preview of an item and answers the live page of a document', async () => {
  expect(
    await preview.open(
      { kind: 'item', collection: 'trips', itemId: 'i1' },
      false,
    ),
  ).toBe('draft')
  expect(resolveSitePreviewUrl).toHaveBeenCalledExactlyOnceWith(
    options,
    { collection: trips, itemId: 'i1' },
    false,
  )
  expect(await preview.open({ kind: 'document', documentId: 'd1' }, true)).toBe(
    'live',
  )
  expect(livePreviewHref).toHaveBeenCalledExactlyOnceWith(options, {
    documentId: 'd1',
  })
  await preview.end()
  expect(exitSitePreview).toHaveBeenCalledExactlyOnceWith(options)
})

it("answers the site's refusals as rejected and a collection it does not define as not found", async () => {
  vi.mocked(livePreviewHref).mockRejectedValue(new Error('No page'))
  await expect(
    preview.open({ kind: 'document', documentId: 'd1' }, true),
  ).rejects.toMatchObject({ code: 'rejected', message: 'No page' })
  await expect(
    preview.open({ kind: 'item', collection: 'missing', itemId: 'i1' }, true),
  ).rejects.toMatchObject({ code: 'not_found' })
})
