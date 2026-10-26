import { getResponse, isPassthroughResponse, type RequestHandler } from 'msw'
import { test as base } from 'next/experimental/testmode/playwright.js'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { site } from './backend/constants'

export { expect } from '@playwright/test'

const collectCoverage = process.env['RBLOCKS_E2E_COVERAGE'] === '1'

type PreviewForm = Record<string, string>

interface PreviewEntry {
  post: (form: PreviewForm) => Promise<{ ok: boolean; status: number }>
  open: (
    accessToken: string,
    next: string,
    fields?: PreviewForm,
  ) => Promise<void>
}

interface MswFixture {
  use: (...handlers: RequestHandler[]) => void
}

export const test = base.extend<{
  msw: MswFixture
  browserCoverage: void
  preview: PreviewEntry
}>({
  /** Answers the server's backend fetches from this test's MSW handlers; Next's own msw fixture still calls msw 2's `handleRequest`. */
  msw: [
    async ({ next }, use) => {
      const handlers: RequestHandler[] = []
      next.onFetch(async (request) => {
        const response = await getResponse(handlers, request)
        return response && isPassthroughResponse(response)
          ? 'continue'
          : response
      })
      await use({ use: (...added) => handlers.unshift(...added) })
    },
    { auto: true },
  ],
  /** Preview POSTs sent by a site page, so testmode routes their backend fetches to this test's MSW handlers. */
  preview: async ({ page }, provide) => {
    const post = async (form: PreviewForm) => {
      if (new URL(page.url()).origin !== site) await page.goto('/healthz')
      return page.evaluate(async (fields) => {
        const response = await fetch('/api/rblocks/preview', {
          method: 'POST',
          headers: { accept: 'application/json' },
          body: new URLSearchParams(fields),
        })
        return { ok: response.ok, status: response.status }
      }, form)
    }
    await provide({
      post,
      async open(accessToken, next, fields = {}) {
        const response = await post({
          action: 'start',
          accessToken,
          next,
          ...fields,
        })
        if (!response.ok)
          throw new Error(`Preview start answered ${response.status}`)
        await page.goto(next)
      },
    })
  },
  /** Records Chromium JS coverage of the app's chunks during `test-e2e:coverage`. */
  browserCoverage: [
    async ({ page }, use, testInfo) => {
      if (!collectCoverage) return use()
      await page.coverage.startJSCoverage({ resetOnNavigation: false })
      await use()
      const entries = await page.coverage.stopJSCoverage()
      const directory = path.join(
        testInfo.project.testDir,
        '../coverage/e2e/browser',
      )
      await mkdir(directory, { recursive: true })
      await writeFile(
        path.join(directory, `${testInfo.testId}.json`),
        JSON.stringify(
          entries
            .filter(({ url }) => url.includes('/_next/static/'))
            .map(({ url, functions }) => ({ url, functions })),
        ),
      )
    },
    { auto: true },
  ],
})
