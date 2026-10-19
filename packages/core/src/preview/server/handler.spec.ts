import { afterEach, describe, expect, test, vi } from 'vitest'

import {
  MAX_PREVIEW_PINS,
  type PreviewIdentity,
  type PreviewSession,
} from '#preview'

import { PreviewAccessError } from './access-error.js'
import { createPreviewHandler, previewDestination } from './handler.js'

const site = 'https://site.test'
const identity = { subject: 'user', expiresAt: 2_000_000_000 }
const session: PreviewSession = {
  ...identity,
  context: { at: null, variants: [] },
}

const documentId = '20000000-0000-4000-8000-000000000001'
const oldVariant = '10000000-0000-4000-8000-000000000001'
const newVariant = '10000000-0000-4000-8000-000000000002'
const otherVariant = '10000000-0000-4000-8000-000000000003'

function fixture() {
  const options = {
    siteUrl: site,
    excludedPaths: ['/api', '/rblocks'],
    authorize: vi.fn(async (): Promise<PreviewIdentity> => identity),
    read: vi.fn(async (): Promise<PreviewSession | null> => session),
    write: vi.fn(async () => {}),
    enable: vi.fn(async () => {}),
    disable: vi.fn(async () => {}),
    variants: vi.fn(async (_documentId: string) => [
      { id: oldVariant },
      { id: newVariant },
    ]),
  }
  return { ...options, handler: createPreviewHandler(options) }
}

function post(values: Record<string, string>, origin = site) {
  return new Request(`${site}/api/rblocks/preview`, {
    method: 'POST',
    headers: { origin },
    body: new URLSearchParams(values),
  })
}

const status = async (
  f: ReturnType<typeof fixture>,
  values: Record<string, string>,
) => (await f.handler(post(values))).status

afterEach(() => vi.useRealTimers())

describe('preview HTTP contract', () => {
  test('returns a JSON destination and the seconds left for enhanced forms without a redirect', async () => {
    vi.setSystemTime((identity.expiresAt - 1000) * 1000)
    const f = fixture()
    const request = post({
      action: 'settings',
      mode: 'automatic',
      next: '/page?q=1#anchor',
    })
    request.headers.set('accept', 'application/json')
    const result = await f.handler(request)
    expect(result.status).toBe(200)
    expect(result.headers.get('location')).toBeNull()
    expect(result.headers.get('cache-control')).toContain('no-store')
    expect(await result.json()).toEqual({
      next: '/page?q=1#anchor',
      expiresIn: 1000,
    })
  })

  test('renews with a fresh token, keeping the same editor’s cookie settings, taking their current preferences and answering the seconds left', async () => {
    vi.setSystemTime(2_000_000_000_000)
    const f = fixture()
    const pinned = { at: null, variants: [oldVariant] }
    const preferences = { locale: 'de', theme: 'dark' }
    f.read.mockResolvedValue({ ...session, context: pinned })
    f.authorize.mockResolvedValue({
      subject: 'user',
      expiresAt: 2_000_000_300,
      preferences,
    })
    const request = post({
      action: 'renew',
      accessToken: 'fresh',
      variant: otherVariant,
      next: '/',
    })
    request.headers.set('accept', 'application/json')
    const result = await f.handler(request)
    expect(await result.json()).toEqual({ next: '/', expiresIn: 300 })
    expect(f.authorize).toHaveBeenCalledWith('fresh')
    expect(f.write).toHaveBeenCalledWith({
      subject: 'user',
      expiresAt: 2_000_000_300,
      context: pinned,
      preferences,
    })
    expect(f.enable).toHaveBeenCalledOnce()
    expect(await status(f, { action: 'renew', next: '/' })).toBe(401)
  })

  test('starts preview from a POSTed token: authorizes, writes, then enables, and preserves navigation context', async () => {
    const f = fixture()
    const result = await f.handler(
      post({
        action: 'start',
        accessToken: 'token',
        next: '/about?x=1#a',
        at: '2030-01-01T00:00:00Z',
      }),
    )
    expect(result.status).toBe(303)
    expect(result.headers.get('location')).toBe('https://site.test/about?x=1#a')
    expect(result.headers.get('referrer-policy')).toBe('no-referrer')
    expect(f.authorize).toHaveBeenCalledExactlyOnceWith('token')
    expect(f.write).toHaveBeenCalledWith({
      ...identity,
      context: { at: '2030-01-01T00:00:00Z', variants: [] },
    })
    expect(f.authorize.mock.invocationCallOrder[0]).toBeLessThan(
      f.write.mock.invocationCallOrder[0]!,
    )
    expect(f.write.mock.invocationCallOrder[0]).toBeLessThan(
      f.enable.mock.invocationCallOrder[0]!,
    )
  })

  test('never enables preview on missing/invalid tokens, settings or destinations', async () => {
    const f = fixture()
    expect(await status(f, { action: 'start' })).toBe(401)
    expect(
      await status(f, { action: 'start', accessToken: 't', at: 'invalid' }),
    ).toBe(400)
    expect(
      await status(f, {
        action: 'start',
        accessToken: 't',
        next: '//evil.test',
      }),
    ).toBe(400)
    f.authorize.mockRejectedValue(new PreviewAccessError())
    expect(await status(f, { action: 'start', accessToken: 't' })).toBe(401)
    expect(f.write).not.toHaveBeenCalled()
    expect(f.enable).not.toHaveBeenCalled()
  })

  test.each([null, { ...session, subject: 'other' }])(
    'renews with the posted context when the cookie holds no session of this editor: %j',
    async (previous) => {
      const f = fixture()
      f.read.mockResolvedValue(previous)
      expect(
        await status(f, {
          action: 'renew',
          accessToken: 'fresh-token',
          at: '2030-01-01T00:00:00Z',
          variant: otherVariant,
        }),
      ).toBe(303)
      expect(f.write).toHaveBeenCalledWith({
        ...identity,
        context: { at: '2030-01-01T00:00:00Z', variants: [otherVariant] },
      })
      expect(f.enable).toHaveBeenCalledOnce()
    },
  )

  test('changes settings only for a cookie session and never enables Draft Mode', async () => {
    const f = fixture()
    f.read.mockResolvedValue(null)
    expect(
      await status(f, {
        action: 'settings',
        accessToken: 'fresh-token',
        mode: 'automatic',
      }),
    ).toBe(401)
    expect(f.authorize).not.toHaveBeenCalled()
    f.read.mockResolvedValue(session)
    expect(await status(f, { action: 'settings', mode: 'automatic' })).toBe(303)
    expect(f.write).toHaveBeenCalledOnce()
    expect(f.enable).not.toHaveBeenCalled()
  })

  test('refuses invalid renewal credentials, malformed pins and cross-origin renewal', async () => {
    const f = fixture()
    const values = { action: 'renew', accessToken: 'fresh-token' }
    expect((await f.handler(post(values, 'https://other.test'))).status).toBe(
      403,
    )
    expect(f.authorize).not.toHaveBeenCalled()
    expect(await status(f, { ...values, variant: 'invalid' })).toBe(400)
    f.authorize.mockRejectedValue(new PreviewAccessError())
    expect(await status(f, values)).toBe(401)
    expect(f.write).not.toHaveBeenCalled()
    expect(f.enable).not.toHaveBeenCalled()
  })

  test('drops the oldest pins once a session holds the most it can', async () => {
    const f = fixture()
    const pins = Array.from({ length: MAX_PREVIEW_PINS }, () =>
      crypto.randomUUID(),
    )
    f.read.mockResolvedValue({
      ...session,
      context: { at: null, variants: pins },
    })
    expect(
      await status(f, {
        action: 'settings',
        mode: 'variant',
        documentId,
        variant: newVariant,
      }),
    ).toBe(303)
    expect(f.write).toHaveBeenCalledWith({
      ...session,
      context: { at: null, variants: [...pins.slice(1), newVariant] },
    })
  })

  test('changes a valid session’s settings without a token, replacing only the selected document’s pin after checking ownership', async () => {
    const f = fixture()
    f.read.mockResolvedValue({
      ...session,
      context: {
        at: '2030-01-01T00:00:00Z',
        variants: [oldVariant, otherVariant],
      },
    })
    expect(
      await status(f, {
        action: 'settings',
        mode: 'variant',
        documentId,
        variant: newVariant,
        next: '/about',
      }),
    ).toBe(303)
    expect(f.authorize).not.toHaveBeenCalled()
    expect(f.variants).toHaveBeenCalledWith(documentId)
    expect(f.write).toHaveBeenCalledWith({
      ...session,
      context: { at: null, variants: [otherVariant, newVariant] },
    })
  })

  test.each([
    { documentId: 'invalid', variant: newVariant },
    { documentId, variant: 'invalid' },
    { documentId, variant: otherVariant },
  ])(
    'refuses malformed or foreign document variants: %j',
    async (selection) => {
      const f = fixture()
      expect(
        await status(f, { action: 'settings', mode: 'variant', ...selection }),
      ).toBe(400)
      expect(f.write).not.toHaveBeenCalled()
    },
  )

  test('automatic selection clears the site clock and all pins', async () => {
    const f = fixture()
    f.read.mockResolvedValue({
      ...session,
      context: {
        at: '2030-01-01T00:00:00Z',
        variants: [oldVariant, otherVariant],
      },
    })
    expect(await status(f, { action: 'settings', mode: 'automatic' })).toBe(303)
    expect(f.write).toHaveBeenCalledWith(session)
  })

  test.each([
    'https://evil.test',
    '//evil.test',
    '/\\evil.test',
    '/%2f/evil.test',
    '/%5cevil.test',
    '/%00',
    '/api/auth',
    '/x/../api/auth',
    '/rblocks/editor',
  ])('refuses unsafe destination %s', (next) => {
    expect(previewDestination(next, site, ['/api', '/rblocks'])).toBeNull()
  })

  test('leaves path exclusions to the adapter', () => {
    expect(previewDestination('/api/page?x=1#a', site)).toBe('/api/page?x=1#a')
  })

  test('exit refuses cross-origin requests and needs no session', async () => {
    const f = fixture()
    f.read.mockResolvedValue(null)
    expect(await status(f, { action: 'settings' })).toBe(401)
    expect(
      (await f.handler(post({ action: 'exit' }, 'https://evil.test'))).status,
    ).toBe(403)
    expect(f.disable).not.toHaveBeenCalled()
    expect(await status(f, { action: 'exit', next: '/about' })).toBe(303)
    expect(f.disable).toHaveBeenCalledOnce()
    expect(f.write).not.toHaveBeenCalled()
  })

  test('answers 405 to GET without reading or modifying a session', async () => {
    const f = fixture()
    const result = await f.handler(
      new Request(`${site}/api/rblocks/preview?accessToken=t&next=/about`),
    )
    expect(result.status).toBe(405)
    expect(result.headers.get('allow')).toBe('POST')
    expect(f.authorize).not.toHaveBeenCalled()
    expect(f.read).not.toHaveBeenCalled()
    expect(f.enable).not.toHaveBeenCalled()
  })

  test.each<Record<string, string>>([
    { action: 'unknown' },
    { action: 'settings', at: 'invalid' },
    { action: 'exit', next: '//other.test' },
  ])(
    'rejects invalid mutations before touching a session: %j',
    async (values) => {
      const f = fixture()
      expect(await status(f, values)).toBe(400)
      expect(f.read).not.toHaveBeenCalled()
      expect(f.write).not.toHaveBeenCalled()
      expect(f.disable).not.toHaveBeenCalled()
    },
  )

  test('accepts same-origin forms whose referrer policy hides the origin', async () => {
    const f = fixture()
    const request = (fetchSite: string) => {
      const exit = post({ action: 'exit', next: '/about' }, 'null')
      exit.headers.set('sec-fetch-site', fetchSite)
      return exit
    }
    expect((await f.handler(request('cross-site'))).status).toBe(403)
    expect((await f.handler(request('same-origin'))).status).toBe(303)
  })

  test('reports a failing variant lookup instead of rejecting the request', async () => {
    const f = fixture()
    f.variants.mockRejectedValue(new TypeError('fetch failed'))
    await expect(
      f.handler(
        post({
          action: 'settings',
          mode: 'variant',
          documentId,
          variant: newVariant,
        }),
      ),
    ).rejects.toThrow('fetch failed')
  })

  test('treats malformed form data as a bad request and propagates unexpected errors', async () => {
    const f = fixture()
    expect(
      (
        await f.handler(
          new Request(`${site}/api/rblocks/preview`, {
            method: 'POST',
            headers: { origin: site },
            body: 'not form data',
          }),
        )
      ).status,
    ).toBe(400)
    const error = new Error('storage unavailable')
    f.read.mockRejectedValue(error)
    await expect(f.handler(post({ action: 'settings' }))).rejects.toBe(error)
  })
})
