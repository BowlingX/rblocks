import { expect, test } from 'next/experimental/testmode/playwright/msw'

import {
  backendFixture,
  documentId,
  entry,
  previewToken,
  site,
  summerVariantId,
  variantId,
} from './backend'

test('Apply renews expired preview access and preserves edits when the editor login needs attention', async ({
  page,
  msw,
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  await page.goto(
    entry(
      await previewToken({ expiresIn: 60 }),
      '/preview-renewal?lang=en#preview',
    ),
  )
  const originalCookie = (await page.context().cookies()).find((cookie) =>
    cookie.name.startsWith('rblocks.preview.'),
  )!
  await page.getByRole('button', { name: /^Draft preview/u }).click()
  await page.getByRole('combobox', { name: 'Selection' }).click()
  await page.getByRole('option', { name: 'Simulate Date', exact: true }).click()
  const date = page.getByLabel('Simulated date and time', { exact: true })
  await date.fill('2030-01-01T12:30')
  // The browser removes the credential cookie when the preview token expires.
  await page.context().clearCookies({ name: /^rblocks\.preview\./u })
  backend.state.signedIn = false
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByRole('dialog', { name: 'Draft preview' }).getByRole('alert'),
  ).toHaveText(
    'Could not renew preview access. Sign in to the editor, then try Apply again.',
  )
  await expect(page).toHaveURL(`${site}/preview-renewal?lang=en#preview`)
  await expect(date).toHaveValue('2030-01-01T12:30')
  await expect(
    page.getByRole('button', { name: 'Apply', exact: true }),
  ).toBeEnabled()
  backend.state.signedIn = true
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(
    page.getByText('Scheduled draft page /preview-renewal', { exact: true }),
  ).toBeVisible()
  expect(backend.renewals).toHaveLength(1)
  expect(backend.renewals[0]!.site).toBe(site)
  expect(await page.content()).not.toContain(backend.renewals[0]!.token)
  expect(
    backend.calls.some(
      ({ operation, authorization, variables }) =>
        operation === 'FetchDraftPageBySlug' &&
        authorization === `Bearer ${backend.renewals[0]!.token}` &&
        variables.context?.at === '2030-01-01T11:30:00.000Z',
    ),
  ).toBe(true)
  const renewedCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === originalCookie.name,
  )!
  expect(renewedCookie.expires).toBeGreaterThan(originalCookie.expires + 600)
})

test('site-wide drafts, metadata, symbols, navigation and pagination stay isolated from live', async ({
  page,
  browser,
  msw,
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
  await page.goto(entry(token, '/preview-isolation'))
  await expect(page).toHaveURL(/\/preview-isolation$/u)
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
  await live.goto('http://localhost:3100/preview-isolation')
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
      .every((call) => call.authorization === `Bearer ${token}`),
  ).toBe(true)
})

test('simulated time clears pins and reaches page, metadata, symbols and document queries', async ({
  page,
  msw,
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  await page.goto(
    entry(await previewToken(), '/preview-time', { variant: variantId }),
  )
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
        (Array.isArray(variables.queries)
          ? variables.queries
          : [variables.queries]
        ).some(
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

test('invalid credentials and redirect targets never enable Draft Mode', async ({
  page,
  msw,
}) => {
  msw.use(...backendFixture().handlers)
  for (const token of [
    'invalid',
    await previewToken({ expiresIn: -1 }),
    await previewToken({ audience: 'https://other.test' }),
    await previewToken({ subject: 'another-editor' }),
  ]) {
    // oxlint-disable-next-line no-await-in-loop -- Each attempt must navigate the same browser independently.
    expect((await page.goto(entry(token, '/preview-denied')))?.status()).toBe(
      401,
    )
    expect(
      // oxlint-disable-next-line no-await-in-loop -- Check the cookie jar after each navigation.
      (await page.context().cookies()).some(
        (cookie) => cookie.name === '__prerender_bypass',
      ),
    ).toBe(false)
  }
  expect(
    (await page.goto(entry(await previewToken(), '//other.test')))?.status(),
  ).toBe(400)
})

test('revoked access is visible and exit still works; opening live clears the site-wide mode', async ({
  page,
  msw,
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  const token = await previewToken()
  await page.goto(entry(token, '/preview-revoked'))
  await expect(
    page.getByText('Draft page /preview-revoked', { exact: true }),
  ).toBeVisible()
  backend.state.revoked = true
  await page.reload()
  await expect(
    page.getByRole('alert').filter({ hasText: 'Preview access has expired' }),
  ).toContainText('Preview access has expired')
  await expect(
    page.getByText('Draft page /preview-revoked', { exact: true }),
  ).toHaveCount(0)
  await page
    .getByRole('alert')
    .getByRole('button', { name: 'Exit preview' })
    .click()
  await expect(
    page.getByRole('button', { name: 'Preview expired', exact: true }),
  ).toHaveCount(0)
  backend.state.revoked = false
  await page.goto(entry(token, '/preview-live'))
  await page.goto(entry(token, '/preview-live', { source: 'live' }))
  await expect(
    page.getByText('Live page /preview-live', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: /^Draft preview/u }),
  ).toHaveCount(0)
})

test('blog articles use saved drafts, include unpublished posts and recover from expired preview', async ({
  page,
  msw,
}) => {
  // Routed browser requests otherwise send no-cache, bypassing Next dev's prerender checks.
  await page.setExtraHTTPHeaders({ 'cache-control': 'max-age=0' })
  const backend = backendFixture()
  msw.use(...backend.handlers)
  const token = await previewToken()
  await page.goto('/blog/post-1')
  await expect(
    page.getByRole('img', { name: 'Live article cover' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Live article post-1' }),
  ).toBeVisible()
  await page.goto(entry(token, '/blog/post-1'))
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
  backend.state.revoked = true
  await page.reload()
  await expect(
    page.getByRole('alert').filter({ hasText: 'Preview access has expired' }),
  ).toBeVisible()
  await page
    .getByRole('alert')
    .getByRole('button', { name: 'Exit preview' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Draft article unpublished-post' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: /^Draft preview/u }),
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
}) => {
  const backend = backendFixture()
  msw.use(...backend.handlers)
  await page.goto(
    entry(await previewToken(), '/preview-variants', { variant: variantId }),
  )
  const trigger = page.getByRole('button', { name: /^Draft preview/u })
  await expect(trigger).toContainText('Early booking 2026')
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Draft preview' })
  await expect(dialog.getByText('Pinned for this document')).toBeVisible()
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
