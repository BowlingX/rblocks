import { setTimeout as sleep } from 'node:timers/promises'

import type { Cluster, Release } from './support/cluster.js'

import { publishedPost } from './support/cms.js'
import { type FakeCdn, purgesWholeSite } from './support/fake-cdn.js'
import { expect, test } from './support/fixtures.js'
import { switchableProxy } from './support/proxy.js'

const RELEASE_KEY = 'rblocks:cdn:www.rblocks.test:release'
const ROLLOUT_MS = 15 * 60_000
const SPAN_EXPORT_MS = 6000
const PREFETCH_HEADERS = [
  'next-router-prefetch',
  'next-router-segment-prefetch',
]

test.describe.configure({ mode: 'serial', timeout: 600_000 })

async function rollOutPurging(
  cluster: Cluster,
  cdn: FakeCdn,
  release: Release,
) {
  const before = await cdn.received()
  await cluster.rollOut(release)
  expect(await cluster.valkey('HGET', RELEASE_KEY, 'id')).toBe(`e2e-${release}`)
  const started = new Set(
    (await cluster.sitePods())
      .filter((pod) => pod.release === release)
      .map((pod) => pod.ip),
  )
  const purges = await cdn.purges(before)
  expect(
    purges.filter((purge) => purgesWholeSite(purge) && started.has(purge.from)),
  ).not.toEqual([])
}

test('an instance that starts after its release rolled out leaves the CDN alone and only checks the token', async ({
  cluster,
  jaeger,
}) => {
  expect(await cluster.valkey('HGET', RELEASE_KEY, 'id')).toBe('e2e-a')
  await cluster.valkey(
    'HSET',
    RELEASE_KEY,
    'since',
    String(Date.now() - ROLLOUT_MS - 60_000),
  )
  const since = Date.now()
  const before = await cluster.sitePods()
  await cluster.kubectl('delete', 'pod', before[0]?.name ?? '')

  const startedRelease = async () => {
    const spans = await jaeger.spans('rblocks.cdn.release', since)
    return spans.find((span) => !before.some((pod) => pod.name === span.pod))
  }
  await expect
    .poll(async () => (await startedRelease())?.pod, { timeout: 180_000 })
    .toBeDefined()
  const release = await startedRelease()
  expect(release?.attributes['rblocks.cdn.release.current_ms']).toBeGreaterThan(
    ROLLOUT_MS,
  )
  await sleep(SPAN_EXPORT_MS)
  const spansOf = async (operation: string) =>
    (await jaeger.spans(operation, since)).filter(
      (span) => span.pod === release?.pod,
    )
  expect(await spansOf('rblocks.cdn.purge_site')).toEqual([])
  expect(await spansOf('rblocks.cdn.verify')).toHaveLength(1)
})

test('a new release purges the CDN as it rolls out, and a browser on the previous one loads the page again', async ({
  cluster,
  cdn,
  cms,
  page,
}) => {
  const seeded = await publishedPost(cms, 'Across releases')
  const proxy = await switchableProxy()
  const onRelease = async (release: Release) => {
    const pod = (await cluster.sitePods()).find(
      (candidate) => candidate.release === release,
    )
    if (!pod) throw new Error(`No site pod on release ${release}`)
    return cluster.siteUrl(pod)
  }
  proxy.switchTo(await onRelease('a'))
  await page.route('**/*', (route) =>
    PREFETCH_HEADERS.some((name) => route.request().headers()[name])
      ? route.abort()
      : route.continue(),
  )
  await page.goto(`${proxy.url}${seeded.categoryPath}`)
  const link = page.getByRole('link', { name: /Across releases/u }).first()
  await expect(link).toBeVisible()
  await page.evaluate(() => {
    Object.assign(window, { loadedByPreviousRelease: true })
  })

  await rollOutPurging(cluster, cdn, 'b')

  proxy.switchTo(await onRelease('b'))
  await link.click()
  await expect(page).toHaveURL(new RegExp(`${seeded.postPath}$`, 'u'))
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Across releases',
  )
  expect(await page.evaluate(() => 'loadedByPreviousRelease' in window)).toBe(
    false,
  )
  expect(await page.content()).toContain('dpl=e2e-b')
  proxy.close()
})

test('rolling back to an earlier release counts as a new release', async ({
  cluster,
  cdn,
}) => {
  await rollOutPurging(cluster, cdn, 'a')
})
