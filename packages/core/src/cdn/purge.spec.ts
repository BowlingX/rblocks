import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { logger } from '#logger'

import { MemoryPurgeQueue } from './memory-purge-queue.js'
import { CloudflarePurger, purgeAfterStart } from './purge.js'

vi.mock('#logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

const zone = {
  zoneId: 'zone-1',
  apiToken: 'purge-token',
  site: 'example.com',
  siteTag: 'site',
}
const SITE = ['example.com/site']
const startZone = (zoneId: string) => ({ ...zone, zoneId })
const rolloutOf = (settled: boolean) => ({
  settled: vi.fn(async () => settled),
  purged: vi.fn(async () => {}),
})
const refusing = () =>
  json(
    {
      success: false,
      errors: [{ code: 10_000, message: 'Authentication error' }],
    },
    { status: 403 },
  )

const json = (body: object, init?: ResponseInit) =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
  })
const ok = () => json({ success: true, errors: [], result: { id: 'purge' } })

function stubFetch(...responses: (() => Response)[]) {
  const send = vi.fn<typeof fetch>(async () => (responses.shift() ?? ok)())
  vi.stubGlobal('fetch', send)
  return send
}

async function setup(...responses: (() => Response)[]) {
  const send = stubFetch(...responses)
  const queue = new CloudflarePurger(zone)
  await queue.connect()
  return { queue, send }
}

const sentTags = (send: ReturnType<typeof stubFetch>) =>
  send.mock.calls.map(
    ([, init]) => (JSON.parse(String(init?.body)) as { tags: string[] }).tags,
  )

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('CloudflarePurger', () => {
  it('collects tags for a moment and purges them in one request, encoded like Cache-Tag', async () => {
    const { queue, send } = await setup()
    queue.purge(['page:/', 'symbol-slug:layout/header'])
    queue.purge(['page:/'])
    await vi.advanceTimersByTimeAsync(249)
    expect(send).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(send).toHaveBeenCalledOnce()
    const [url, init] = send.mock.calls[0] ?? []
    expect(String(url)).toBe(
      'https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache',
    )
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('authorization')).toBe(
      'Bearer purge-token',
    )
    expect(sentTags(send)).toEqual([
      ['example.com/page%3A%2F', 'example.com/symbol-slug%3Alayout%2Fheader'],
    ])
  })

  it('sends at most 100 tags per request and skips tags Cloudflare would reject', async () => {
    const { queue, send } = await setup()
    queue.purge([
      ...Array.from({ length: 250 }, (_, index) => `tag-${index}`),
      'x'.repeat(1013),
    ])
    await vi.advanceTimersByTimeAsync(250)
    expect(sentTags(send).map((tags) => tags.length)).toEqual([100, 100, 50])
  })

  it('purges the whole site instead when the queue needs more requests than the rate limit allows', async () => {
    const { queue, send } = await setup()
    queue.purge(Array.from({ length: 2600 }, (_, index) => `tag-${index}`))
    await vi.advanceTimersByTimeAsync(250)
    expect(sentTags(send)).toEqual([SITE])
  })

  it('counts a purge of the whole site against the rate limit', async () => {
    const { queue, send } = await setup()
    await queue.purgeSite()
    queue.purge(Array.from({ length: 2500 }, (_, index) => `tag-${index}`))
    await vi.advanceTimersByTimeAsync(250)
    expect(sentTags(send)).toEqual([SITE, SITE])
  })

  it('waits for the rate limit once its burst is spent', async () => {
    const { queue, send } = await setup()
    queue.purge(Array.from({ length: 2500 }, (_, index) => `tag-${index}`))
    await vi.advanceTimersByTimeAsync(250)
    queue.purge(['late'])
    await vi.advanceTimersByTimeAsync(250)
    expect(send).toHaveBeenCalledTimes(25)
    await vi.advanceTimersByTimeAsync(12_000)
    expect(sentTags(send).at(-1)).toEqual(['example.com/late'])
  })

  it('retries failed purges with backoff, honoring Retry-After', async () => {
    const { queue, send } = await setup(
      () => json({ success: false }, { status: 503 }),
      () => {
        throw new TypeError('fetch failed')
      },
      () =>
        json(
          { success: false },
          { status: 429, headers: { 'retry-after': '30' } },
        ),
    )
    queue.purge(['page:/'])
    await vi.advanceTimersByTimeAsync(250)
    await vi.advanceTimersByTimeAsync(5000)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(send).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(29_999)
    expect(send).toHaveBeenCalledTimes(3)
    await vi.advanceTimersByTimeAsync(1)
    expect(sentTags(send)).toEqual(
      Array.from({ length: 4 }, () => ['example.com/page%3A%2F']),
    )
    expect(logger.warn).toHaveBeenCalledTimes(3)
  })

  it('resends the requests of a failed purge as they were, counting only those it sent against the rate limit', async () => {
    const { queue, send } = await setup(() =>
      json({ success: false }, { status: 503 }),
    )
    queue.purge(Array.from({ length: 2000 }, (_, index) => `tag-${index}`))
    await vi.advanceTimersByTimeAsync(250)
    await vi.advanceTimersByTimeAsync(5000)
    expect(sentTags(send)).toHaveLength(21)
    expect(sentTags(send)).not.toContainEqual(SITE)
  })

  it('purges a new tag soon while a later purge is pending', async () => {
    const send = stubFetch()
    const later = vi.fn(async () => ({ requests: [], nextMs: 10_000 }))
    const queue = new MemoryPurgeQueue(zone)
    const purger = new CloudflarePurger(zone, {
      add: (tags) => queue.add(tags),
      retry: (tags, delayMs, unsent) => queue.retry(tags, delayMs, unsent),
      spend: () => queue.spend(),
      take: () => (later.mock.calls.length > 0 ? queue.take() : later()),
    })
    await purger.connect()
    purger.resume()
    await vi.advanceTimersByTimeAsync(250)
    purger.purge(['page:/'])
    await vi.advanceTimersByTimeAsync(250)
    expect(sentTags(send)).toEqual([['example.com/page%3A%2F']])
  })

  it('holds new tags until a backoff ends', async () => {
    const { queue, send } = await setup(() =>
      json(
        { success: false },
        { status: 429, headers: { 'retry-after': '30' } },
      ),
    )
    queue.purge(['page:/'])
    await vi.advanceTimersByTimeAsync(250)
    queue.purge(['page:/other'])
    await vi.advanceTimersByTimeAsync(29_000)
    expect(send).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1000)
    expect(sentTags(send).at(-1)).toEqual([
      'example.com/page%3A%2F',
      'example.com/page%3A%2Fother',
    ])
  })

  it('logs and drops a purge Cloudflare refuses', async () => {
    const { queue, send } = await setup(() =>
      json(
        {
          success: false,
          errors: [{ code: 10_000, message: 'Authentication error' }],
        },
        { status: 403 },
      ),
    )
    queue.purge(['page:/'])
    await vi.advanceTimersByTimeAsync(60_000)
    expect(send).toHaveBeenCalledOnce()
    expect(logger.error).toHaveBeenCalledWith(
      { err: expect.objectContaining({ status: 403 }) },
      expect.stringContaining('BLOCKS_CLOUDFLARE_ZONE_ID'),
    )
  })
})

describe('purgeAfterStart', () => {
  it('purges the site at start and again after the previous release drained, and records that the release purged', async () => {
    const send = stubFetch()
    const rollout = rolloutOf(false)
    await purgeAfterStart(startZone('start-zone'), rollout)
    expect(rollout.purged).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(250)
    await vi.advanceTimersByTimeAsync(120_000)
    expect(sentTags(send)).toEqual([SITE, SITE])
  })

  it('only checks the token when this release already purged the CDN as it rolled out', async () => {
    const send = stubFetch()
    await purgeAfterStart(startZone('settled-zone'), rolloutOf(true))
    await vi.advanceTimersByTimeAsync(120_250)
    expect(sentTags(send)).toEqual([['example.com/rblocks%3Astart-check']])
  })

  it('refuses to start when Cloudflare refuses the token, even after this release rolled out', async () => {
    stubFetch(refusing)
    await expect(
      purgeAfterStart(startZone('settled-refused-zone'), rolloutOf(true)),
    ).rejects.toThrow('Cloudflare refused the cache purge')
  })

  it('refuses to start when Cloudflare refuses the token, and records no purge for the release', async () => {
    stubFetch(refusing)
    const rollout = rolloutOf(false)
    await expect(
      purgeAfterStart(startZone('refused-zone'), rollout),
    ).rejects.toThrow('Cloudflare refused the cache purge')
    expect(rollout.purged).not.toHaveBeenCalled()
  })

  it('refuses to start when the site lacks the Cloudflare SDK', async () => {
    vi.doMock('cloudflare', () => {
      throw new Error("Cannot find package 'cloudflare'")
    })
    vi.resetModules()
    const fresh = await import('./purge.js')
    await expect(
      fresh.purgeAfterStart(startZone('sdk-zone'), rolloutOf(false)),
    ).rejects.toThrow('cloudflare package')
    vi.doUnmock('cloudflare')
  })

  it('starts when Cloudflare does not answer in time and purges later', async () => {
    const send = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'))
          })
        }),
    )
    vi.stubGlobal('fetch', send)
    const starting = purgeAfterStart(startZone('slow-zone'), rolloutOf(false))
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledOnce()
    })
    await vi.advanceTimersByTimeAsync(5000)
    await expect(starting).resolves.toBeUndefined()
    send.mockImplementation(async () => ok())
    await vi.advanceTimersByTimeAsync(250)
    expect(sentTags(send)).toEqual([SITE, SITE])
  })

  it('starts while Cloudflare is unavailable and purges once it answers', async () => {
    const send = stubFetch(() => json({ success: false }, { status: 503 }))
    await purgeAfterStart(startZone('unavailable-zone'), rolloutOf(false))
    await vi.advanceTimersByTimeAsync(250)
    expect(sentTags(send)).toEqual([SITE, SITE])
  })
})
