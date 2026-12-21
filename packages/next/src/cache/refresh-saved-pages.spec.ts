import {
  areTagsExpired,
  areTagsStale,
  tagsManifest,
} from 'next/dist/server/lib/incremental-cache/tags-manifest.external.js'
import { nodeFs } from 'next/dist/server/lib/node-fs-methods'
import { tmpdir } from 'node:os'
import { afterEach, expect, it, vi } from 'vitest'

import { fileSystemCache } from '#cdn/next-internals.js'

import { refreshSavedPages } from './refresh-saved-pages.js'
import { SITE_TAG } from './site-tag.js'

const FileSystemCache = fileSystemCache()
const context = {
  fs: nodeFs,
  serverDistDir: tmpdir(),
  revalidatedTags: [],
  _requestHeaders: {},
}
const layout = [SITE_TAG]
const at = (offset: number) =>
  performance.timeOrigin + performance.now() + offset

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  tagsManifest.delete(SITE_TAG)
})

it('renders pages saved before the start again, but still serves them until then', () => {
  const saved = at(-1000)
  const Handler = refreshSavedPages(FileSystemCache)
  expect(areTagsStale(layout, saved)).toBe(false)
  void new Handler(context)
  expect(areTagsStale(layout, saved)).toBe(true)
  expect(areTagsExpired(layout, saved)).toBe(false)
})

it('keeps the pages rendered since the start, although Next.js creates a handler per request', () => {
  const Handler = refreshSavedPages(FileSystemCache)
  void new Handler(context)
  const rendered = at(0)
  vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 5000)
  void new Handler(context)
  expect(areTagsStale(layout, rendered)).toBe(false)
})

it('leaves the saved pages alone while Next.js builds the site', () => {
  vi.stubEnv('NEXT_PHASE', 'phase-production-build')
  expect(refreshSavedPages(FileSystemCache)).toBe(FileSystemCache)
})
