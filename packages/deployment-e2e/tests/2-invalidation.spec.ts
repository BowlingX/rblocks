import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'

import { publishedPost } from './support/cms.js'
import { cacheTag, itemTag, purgesTags } from './support/fake-cdn.js'
import { expect, test } from './support/fixtures.js'

const TRAIL_MS = 10_000
const TOPICS_TAG = cacheTag('collection:topics')

test('a publish purges the changed page from the CDN once, and once more after a pause', async ({
  cms,
  cdn,
}) => {
  const seeded = await publishedPost(cms, 'Before the change')
  const purgesPost = purgesTags(itemTag(seeded.post.rowId))
  await cdn.settle()
  await expect
    .poll(async () => {
      const response = await cdn.get(seeded.postPath)
      const body = await response.text()
      return `${response.headers.get('cf-cache-status')} ${body.includes('Before the change')}`
    })
    .toBe('HIT true')
  const before = await cdn.received()

  await cms.updateItem(seeded.post, { title: 'After the change' })
  expect(await cms.publish(seeded.post.rowId)).toBe('applied')

  const postPurges = async () => (await cdn.purges(before)).filter(purgesPost)
  await expect.poll(async () => (await postPurges()).length).toBe(1)
  await expect
    .poll(async () =>
      (await (await cdn.get(seeded.postPath)).text()).includes(
        'After the change',
      ),
    )
    .toBe(true)
  await expect.poll(async () => (await postPurges()).length).toBe(2)
  await sleep(5000)
  const [first, trailing, ...more] = await postPurges()
  expect(more).toEqual([])
  expect((trailing?.at ?? 0) - (first?.at ?? 0)).toBeGreaterThanOrEqual(
    TRAIL_MS - 1000,
  )
  expect(
    (await cdn.purges(before)).filter((purge) => purge.status !== 200),
  ).toEqual([])
})

test('a write to a live collection purges the pages that list it', async ({
  cms,
  cdn,
}) => {
  const before = await cdn.received()
  const topic = await cms.createItem('topics', {
    name: `Topic ${randomUUID().slice(0, 8)}`,
  })
  await expect
    .poll(async () =>
      (await cdn.purges(before)).some(
        purgesTags(TOPICS_TAG, itemTag(topic.rowId)),
      ),
    )
    .toBe(true)
})

test('changes made while the backend was unreachable are replayed once it is back', async ({
  cms,
  cdn,
  gate,
  jaeger,
}) => {
  await gate('close')
  const since = Date.now()
  const before = await cdn.received()
  const topic = await cms.createItem('topics', {
    name: `Missed topic ${randomUUID().slice(0, 8)}`,
  })
  const purgesTopic = purgesTags(itemTag(topic.rowId))
  await sleep(5000)
  expect((await cdn.purges(before)).filter(purgesTopic)).toEqual([])

  await gate('open')
  await expect
    .poll(async () => (await cdn.purges(before)).some(purgesTopic), {
      timeout: 90_000,
    })
    .toBe(true)
  await expect
    .poll(async () =>
      (await jaeger.spans('rblocks.cache.replay', since)).some(
        ({ attributes }) =>
          attributes['rblocks.cache.replay.missed'] === 'changes' &&
          (attributes['rblocks.cache.replay.count'] as number) > 0,
      ),
    )
    .toBe(true)
})
