import type { TracedSpan } from './support/jaeger.js'

import { publishedPost } from './support/cms.js'
import { expect, test } from './support/fixtures.js'

const cacheStatus = async (site: string, path: string) =>
  (await fetch(`${site}${path}`)).headers.get('x-nextjs-cache')

const tagsOf = (span: TracedSpan) =>
  (span.attributes['rblocks.cache.tags'] ?? []) as string[]

const cacheTagsOf = (response: Response) =>
  (response.headers.get('cache-tag') ?? '')
    .split(',')
    .map((tag) => decodeURIComponent(tag.slice(tag.indexOf('/') + 1)))

test('every instance serves the current release', async ({ cluster }) => {
  const pods = await cluster.sitePods()
  expect(pods.map((pod) => pod.release)).toEqual(['a', 'a'])
  const pages = await Promise.all(
    pods.map(async (pod) => (await fetch(await cluster.siteUrl(pod))).text()),
  )
  for (const html of pages) expect(html).toContain('dpl=e2e-a')
})

test('a revalidation on one instance expires the page on the other and is traced across both', async ({
  cdn,
  cluster,
  cms,
  jaeger,
  revalidateSecret,
}) => {
  const { post, postPath } = await publishedPost(cms, 'Shared revalidation')
  await cdn.settle()
  const [first, second] = await cluster.sitePods()
  if (!first || !second) throw new Error('Expected two site pods')
  const [receiving, following] = await Promise.all([
    cluster.siteUrl(first),
    cluster.siteUrl(second),
  ])
  await Promise.all(
    [receiving, following].map((site) =>
      expect.poll(() => cacheStatus(site, postPath)).toBe('HIT'),
    ),
  )
  const tags = cacheTagsOf(await fetch(`${following}${postPath}`))
  const tag = tags.find((candidate) => candidate.includes(post.rowId))
  expect(tag, `no tag of the post among ${tags.join(', ')}`).toBeDefined()

  const since = Date.now()
  const revalidated = await fetch(`${receiving}/api/rblocks/revalidate`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${revalidateSecret}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ tags: [tag] }),
  })
  expect(revalidated.status).toBe(200)
  await expect
    .poll(() => cacheStatus(following, postPath), { timeout: 10_000 })
    .not.toBe('HIT')

  await expect
    .poll(async () => {
      const [shares, syncs] = await Promise.all([
        jaeger.spans('rblocks.cache.share', since),
        jaeger.spans('rblocks.cache.sync', since),
      ])
      const share = shares.find(
        (span) => span.pod === first.name && tagsOf(span).join() === tag,
      )
      return syncs
        .filter((span) =>
          span.links.some((link) => link.spanId === share?.spanId),
        )
        .map((span) => span.pod)
    })
    .toEqual([second.name])
})
