import type { Page } from '@playwright/test'

import {
  asArray,
  backendFixture,
  documentId,
  draftToken,
  previewToken,
  site,
  summerVariantId,
  variantId,
} from './backend'
import { expect, test } from './fixtures'

const draftModeCookie = async (page: Page) =>
  (await page.context().cookies()).some(
    (cookie) => cookie.name === '__prerender_bypass',
  )

const previewCookies = async (page: Page) =>
  (await page.context().cookies())
    .map(({ name }) => name)
    .filter(
      (name) =>
        name === '__prerender_bypass' || name.startsWith('rblocks.preview.'),
    )

async function expectPreviewEnded(page: Page) {
  const notice = page
    .getByRole('complementary', { name: 'Draft preview' })
    .getByRole('status')
  await expect(notice).toContainText('Preview ended')
  await expect(notice).toContainText('Open preview again from the editor.')
  await expect(
    page.getByRole('button', { name: /^Draft preview/u }),
  ).toHaveCount(0)
  await expect.poll(() => draftModeCookie(page)).toBe(false)
  await notice.getByRole('button', { name: 'Close' }).click()
  await expect(notice).toHaveCount(0)
}

test('Apply renews an expired session through the editor login and ends preview when it cannot', async ({
  page,
  msw,
  preview,
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  await preview.open(
    await previewToken({ expiresIn: 120 }),
    '/preview-renewal?lang=en#preview',
  )
  const originalCookie = (await page.context().cookies()).find((cookie) =>
    cookie.name.startsWith('rblocks.preview.'),
  )!
  await page.getByRole('button', { name: /^Draft preview/u }).click()
  await page.getByRole('combobox', { name: 'Selection' }).click()
  await page.getByRole('option', { name: 'Simulate Date', exact: true }).click()
  await page
    .getByLabel('Simulated date and time', { exact: true })
    .fill('2030-01-01T12:30')
  await page.context().clearCookies({ name: /^rblocks\.preview\./u })
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByText('Scheduled draft page /preview-renewal', { exact: true }),
  ).toBeVisible()
  expect(backend.renewals).toHaveLength(1)
  expect(backend.renewals[0]!.site).toBe(site)
  expect(await page.content()).not.toContain(backend.renewals[0]!.token)
  expect(
    backend.calls.some(
      ({ operation, variables }) =>
        operation === 'FetchDraftPageBySlug' &&
        variables.context?.at === '2030-01-01T11:30:00.000Z',
    ),
  ).toBe(true)
  const renewedCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === originalCookie.name,
  )!
  expect(renewedCookie.expires).toBeGreaterThan(originalCookie.expires + 600)

  await page.context().clearCookies({ name: /^rblocks\.preview\./u })
  backend.state.signedIn = false
  await page.getByRole('button', { name: /^Draft preview/u }).click()
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expectPreviewEnded(page)
})

test('site-wide drafts, metadata, symbols, navigation and pagination stay isolated from live', async ({
  page,
  browser,
  msw,
  preview,
}, testInfo) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  const token = await previewToken()
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/preview-isolation')
  await expect(
    page.getByText('Live page /preview-isolation', { exact: true }),
  ).toBeVisible()
  await preview.open(token, '/preview-isolation')
  await expect(
    page.getByText('Draft page /preview-isolation', { exact: true }),
  ).toBeVisible()
  await expect(page).toHaveTitle('Draft metadata')
  await expect(
    page.getByText('Draft /layout/header', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Draft inline symbol', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Draft post 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Load more', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Draft post 4' })).toBeVisible()
  await page.getByRole('link', { name: 'Next draft page' }).click()
  await expect(
    page.getByText('Draft page /preview-next', { exact: true }),
  ).toBeVisible()
  const cookies = await page.context().cookies()
  expect(
    cookies.find((cookie) => cookie.name.startsWith('rblocks.preview.')),
  ).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' })
  expect(cookies.some((cookie) => cookie.name === '__prerender_bypass')).toBe(
    true,
  )
  expect(await page.content()).not.toContain(token)
  // Separate browser context has no preview cookies; exercise the already cached live page.
  const visitor = await browser.newContext()
  const live = await visitor.newPage()
  await live.goto(`${site}/preview-isolation`)
  await expect(
    live.getByText('Live page /preview-isolation', { exact: true }),
  ).toBeVisible()
  await expect(live.getByRole('button', { name: 'Draft preview' })).toHaveCount(
    0,
  )
  await visitor.close()
  // Public-site overlays must not cover the controls or the portaled popover.
  await page.evaluate(() => {
    const overlay = document.createElement('div')
    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '10000',
    })
    document.body.append(overlay)
    window.scrollTo({ top: 0, behavior: 'instant' })
  })
  const trigger = page.getByRole('button', {
    name: /^Draft preview/u,
  })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Draft preview' })
  await expect(dialog).toHaveCSS('opacity', '1')
  const beforeScroll = await dialog.boundingBox()
  const triggerBeforeScroll = await trigger.boundingBox()
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }))
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0)
  expect((await dialog.boundingBox())?.y).toBeCloseTo(beforeScroll!.y, 0)
  expect((await trigger.boundingBox())?.y).toBeCloseTo(
    triggerBeforeScroll!.y,
    0,
  )
  await page.screenshot({
    path: testInfo.outputPath('preview-controls.png'),
    animations: 'disabled',
  })
  await page.getByRole('button', { name: 'Exit preview', exact: true }).click()
  await expect(
    page.getByText('Live page /preview-next', { exact: true }),
  ).toBeVisible()
  expect(errors).toEqual([])
  expect(
    backend.calls
      .filter(
        (call) =>
          'published' in call.variables && call.variables.published === false,
      )
      .every((call) => call.authorization === `Bearer ${draftToken}`),
  ).toBe(true)
})

test('simulated time clears pins and reaches page, metadata, symbols and document queries', async ({
  page,
  msw,
  preview,
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  await preview.open(await previewToken(), '/preview-time', {
    variant: variantId,
  })
  await expect(
    page.getByText('Pinned draft page /preview-time', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: /^Draft preview/u }).click()
  await page.getByRole('combobox', { name: 'Selection' }).click()
  await page.getByRole('option', { name: 'Simulate Date', exact: true }).click()
  await page
    .getByLabel('Simulated date and time', { exact: true })
    .fill('2030-01-01T12:30')
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByText('Scheduled draft page /preview-time', { exact: true }),
  ).toBeVisible()
  await expect(page).toHaveTitle('Scheduled draft metadata')
  await expect(
    page.getByText('Scheduled draft /layout/header', { exact: true }),
  ).toBeVisible()
  expect(
    backend.calls.some(
      ({ operation, variables }) =>
        operation === 'ContentDocumentItemsBatch' &&
        asArray(variables.queries).some(
          ({ context }) =>
            context?.at === '2030-01-01T11:30:00.000Z' &&
            context.variants === null,
        ),
    ),
  ).toBe(true)
  await page.getByRole('button', { name: /^Draft preview/u }).click()
  await page.getByRole('button', { name: 'Clear' }).click()
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByText('Draft page /preview-time', { exact: true }),
  ).toBeVisible()
})

const rejectedCredentials = {
  malformed: () => Promise.resolve('invalid'),
  expired: () => previewToken({ expiresIn: -1 }),
  'other site': () => previewToken({ site: 'https://other.test' }),
}

for (const [name, token] of Object.entries(rejectedCredentials)) {
  test(`${name} credentials never enable Draft Mode`, async ({
    page,
    msw,
    preview,
  }) => {
    msw.use(...backendFixture().handlers)
    const response = await preview.post({
      action: 'start',
      accessToken: await token(),
      next: '/preview-denied',
    })
    expect(response.status).toBe(401)
    expect(await previewCookies(page)).toEqual([])
  })
}

test('redirect targets off the site are rejected', async ({
  page,
  msw,
  preview,
}) => {
  msw.use(...backendFixture().handlers)
  const response = await preview.post({
    action: 'start',
    accessToken: await previewToken(),
    next: '//other.test',
  })
  expect(response.status).toBe(400)
  expect(await previewCookies(page)).toEqual([])
})

test('an ended session renews silently or ends preview; opening live clears the site-wide mode', async ({
  page,
  msw,
  preview,
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  const token = await previewToken({ expiresIn: 120 })
  await preview.open(token, '/preview-expired')
  await expect(
    page.getByText('Draft page /preview-expired', { exact: true }),
  ).toBeVisible()
  await page.context().clearCookies({ name: /^rblocks\.preview\./u })
  await page.reload()
  await expect(
    page.getByText('Draft page /preview-expired', { exact: true }),
  ).toBeVisible()
  expect(backend.renewals).toHaveLength(1)

  await page.context().clearCookies({ name: /^rblocks\.preview\./u })
  backend.state.signedIn = false
  await page.reload()
  await expectPreviewEnded(page)

  await preview.open(token, '/preview-live')
  expect(
    (await preview.post({ action: 'exit', next: '/preview-live' })).ok,
  ).toBe(true)
  await page.goto('/preview-live')
  await expect(
    page.getByText('Live page /preview-live', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /^Draft preview/u }),
  ).toHaveCount(0)
})

test('blog articles use saved drafts, include unpublished posts and end cleanly with the editor login', async ({
  page,
  msw,
  preview,
}) => {
  // Routed browser requests otherwise send no-cache, bypassing Next dev's prerender checks.
  await page.setExtraHTTPHeaders({ 'cache-control': 'max-age=0' })
  const backend = backendFixture()
  msw.use(...backend.handlers)
  const token = await previewToken({ expiresIn: 120 })
  await page.goto('/blog/post-1')
  await expect(
    page.getByRole('img', { name: 'Live article cover' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Live article post-1' }),
  ).toBeVisible()
  await preview.open(token, '/blog/post-1')
  await expect(
    page.getByRole('img', { name: 'Draft article cover' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Draft article post-1' }),
  ).toBeVisible()
  await expect(
    page.getByText('Draft article body', { exact: true }),
  ).toBeVisible()
  await expect(page).toHaveTitle('Draft article post-1')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    /noindex/u,
  )
  await page.goto('/blog/unpublished-post')
  await expect(
    page.getByRole('heading', { name: 'Draft article unpublished-post' }),
  ).toBeVisible()
  await page.context().clearCookies({ name: /^rblocks\.preview\./u })
  backend.state.signedIn = false
  await page.reload()
  await expectPreviewEnded(page)
  await expect(
    page.getByRole('heading', { name: 'Draft article unpublished-post' }),
  ).toHaveCount(0)
  await page.goto('/blog/post-1')
  await expect(
    page.getByRole('img', { name: 'Live article cover' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Live article post-1' }),
  ).toBeVisible()
})

test('variant names, switching and pins follow the rendered document across client navigation', async ({
  page,
  msw,
  preview,
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  await preview.open(await previewToken(), '/preview-variants', {
    variant: variantId,
  })
  const trigger = page.getByRole('button', { name: /^Draft preview/u })
  await expect(trigger).toContainText('Early booking 2026')
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Draft preview' })
  await expect(dialog.getByText('Pinned for this document')).toBeVisible()
  expect(
    backend.calls.some(
      ({ operation }) => operation === 'FetchDocumentVariants',
    ),
  ).toBe(false)
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'instant' }))
  const scrollBefore = await page.evaluate(() => window.scrollY)
  expect(scrollBefore).toBeGreaterThan(0)
  await dialog.getByRole('combobox', { name: 'Variant' }).click()
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBe(scrollBefore)
  await page.getByRole('option', { name: 'Summer', exact: true }).click()
  await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(trigger).toContainText('Summer')
  expect(
    backend.calls.some(
      ({ operation, variables }) =>
        operation === 'FetchDocumentVariants' &&
        variables.documentId === documentId,
    ),
  ).toBe(true)
  expect(
    backend.calls.some(
      ({ operation, variables }) =>
        operation === 'FetchDraftPageBySlug' &&
        variables.context?.variants?.includes(summerVariantId),
    ),
  ).toBe(true)
  await page.getByRole('link', { name: 'Next draft page' }).click()
  await expect(trigger).toContainText('Next baseline')
  await trigger.click()
  await expect(dialog.getByText('Selected by schedule')).toBeVisible()
  await expect(
    dialog.getByText(
      'Variant pins are saved for other documents. They do not override this page’s selection.',
    ),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await page.goBack()
  await expect(trigger).toContainText('Summer')
  await page.getByRole('link', { name: 'Draft post 1' }).click()
  await expect(
    page.getByRole('heading', { name: 'Draft article post-1' }),
  ).toBeVisible()
  await expect(trigger).toHaveText('Draft preview')
  await trigger.click()
  await expect(
    dialog.getByText('This route has no page variant to select.'),
  ).toBeVisible()
  await expect(dialog.getByRole('combobox', { name: 'Variant' })).toHaveCount(0)
})
