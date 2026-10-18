import { describe, expect, test, vi } from 'vitest'

import { PreviewAccessError, type PreviewSession } from '../index.js'
import { createPreviewHandler, previewDestination } from './handler.js'

const identity = {
  kind: 'editor' as const,
  subject: 'user',
  site: 'https://site.test',
  expiresAt: 2_000_000_000,
}
const session: PreviewSession = {
  accessToken: 'token',
  identity,
  context: { at: null, variants: [] },
}

const documentId = '20000000-0000-4000-8000-000000000001'
const oldVariant = '10000000-0000-4000-8000-000000000001'
const newVariant = '10000000-0000-4000-8000-000000000002'
const otherVariant = '10000000-0000-4000-8000-000000000003'

function fixture() {
  const options = {
    siteUrl: identity.site,
    excludedPaths: ['/custom-api', '/rblocks'],
    authorize: vi.fn(async () => identity),
    read: vi.fn(async (): Promise<PreviewSession | null> => session),
    write: vi.fn(async () => {}),
    enable: vi.fn(async () => {}),
    disable: vi.fn(async () => {}),
    variants: vi.fn(async (_session: PreviewSession, _documentId: string) => [
      { id: oldVariant },
      { id: newVariant },
    ]),
  }
  return { ...options, handler: createPreviewHandler(options) }
}

function post(values: Record<string, string>, origin = identity.site) {
  return new Request(`${identity.site}/api/rblocks/preview`, {
    method: 'POST',
    headers: { origin },
    body: new URLSearchParams(values),
  })
}

describe('preview HTTP contract', () => {
  test('returns a JSON destination for enhanced forms without a redirect', async () => {
    const f = fixture()
    const request = post({
      action: 'settings',
      previewMode: 'automatic',
      next: '/page?q=1#anchor',
    })
    request.headers.set('accept', 'application/json')
    const result = await f.handler(request)
    expect(result.status).toBe(200)
    expect(result.headers.get('location')).toBeNull()
    expect(result.headers.get('cache-control')).toContain('no-store')
    expect(await result.json()).toEqual({ next: '/page?q=1#anchor' })
  })

  test.each([null, new PreviewAccessError()])(
    'accepts a fresh credential after the cookie is missing or expired: %s',
    async (previous) => {
      const f = fixture()
      if (previous) f.read.mockRejectedValue(previous)
      else f.read.mockResolvedValue(null)
      const result = await f.handler(
        post({
          action: 'settings',
          accessToken: 'fresh-token',
          previewMode: 'variant',
          documentId,
          variant: newVariant,
          variantPin: otherVariant,
        }),
      )
      expect(result.status).toBe(303)
      expect(f.authorize).toHaveBeenCalledExactlyOnceWith('fresh-token')
      expect(f.write).toHaveBeenCalledWith({
        accessToken: 'fresh-token',
        identity,
        context: { at: null, variants: [otherVariant, newVariant] },
      })
      expect(f.enable).toHaveBeenCalledOnce()
    },
  )

  test('preserves newer cookie settings when renewing the same editor’s token', async () => {
    const f = fixture()
    f.read.mockResolvedValue({
      ...session,
      context: { at: null, variants: [otherVariant, oldVariant] },
    })
    await f.handler(
      post({
        action: 'settings',
        accessToken: 'fresh-token',
        previewMode: 'variant',
        documentId,
        variant: newVariant,
      }),
    )
    expect(f.write).toHaveBeenCalledWith(
      expect.objectContaining({
        accessToken: 'fresh-token',
        context: { at: null, variants: [otherVariant, newVariant] },
      }),
    )
  })

  test('refuses invalid renewal credentials, malformed pins and cross-origin renewal', async () => {
    const f = fixture()
    const values = {
      action: 'settings',
      accessToken: 'fresh-token',
      previewMode: 'automatic',
    }
    expect((await f.handler(post(values, 'https://other.test'))).status).toBe(
      403,
    )
    expect(f.authorize).not.toHaveBeenCalled()
    expect(
      (await f.handler(post({ ...values, variantPin: 'invalid' }))).status,
    ).toBe(400)
    f.authorize.mockRejectedValue(new PreviewAccessError())
    expect((await f.handler(post(values))).status).toBe(401)
    expect(f.write).not.toHaveBeenCalled()
    expect(f.enable).not.toHaveBeenCalled()
  })

  test('replaces only the selected document’s pin after checking access and ownership', async () => {
    const f = fixture()
    f.read.mockResolvedValue({
      ...session,
      context: {
        at: '2030-01-01T00:00:00Z',
        variants: [oldVariant, otherVariant],
      },
    })
    const result = await f.handler(
      post({
        action: 'settings',
        previewMode: 'variant',
        documentId,
        variant: newVariant,
        next: '/about',
      }),
    )
    expect(result.status).toBe(303)
    expect(f.variants).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: 'token' }),
      documentId,
    )
    expect(f.authorize.mock.invocationCallOrder[0]).toBeLessThan(
      f.variants.mock.invocationCallOrder[0]!,
    )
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
        (
          await f.handler(
            post({ action: 'settings', previewMode: 'variant', ...selection }),
          )
        ).status,
      ).toBe(400)
      expect(f.write).not.toHaveBeenCalled()
    },
  )

  test('never queries variants after authorization fails', async () => {
    const f = fixture()
    f.authorize.mockRejectedValue(new PreviewAccessError())
    expect(
      (
        await f.handler(
          post({
            action: 'settings',
            previewMode: 'variant',
            documentId,
            variant: newVariant,
          }),
        )
      ).status,
    ).toBe(401)
    expect(f.variants).not.toHaveBeenCalled()
    expect(f.write).not.toHaveBeenCalled()
  })

  test('automatic selection clears the site clock and all pins', async () => {
    const f = fixture()
    f.read.mockResolvedValue({
      ...session,
      context: {
        at: '2030-01-01T00:00:00Z',
        variants: [oldVariant, otherVariant],
      },
    })
    expect(
      (await f.handler(post({ action: 'settings', previewMode: 'automatic' })))
        .status,
    ).toBe(303)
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
    '/custom-api/preview',
    '/rblocks/editor',
  ])('refuses unsafe destination %s', (next) => {
    expect(
      previewDestination(next, identity.site, ['/custom-api', '/rblocks']),
    ).toBeNull()
  })

  test('authorizes before writing, strips the credential on redirect, and preserves navigation context', async () => {
    const f = fixture()
    const result = await f.handler(
      new Request(
        `${identity.site}/api/rblocks/preview?accessToken=token&next=%2Fabout%3Fx%3D1%23a&at=2030-01-01T00:00:00Z`,
      ),
    )
    expect(result.status).toBe(303)
    expect(result.headers.get('location')).toBe('https://site.test/about?x=1#a')
    expect(result.headers.get('cache-control')).toContain('no-store')
    expect(result.headers.get('referrer-policy')).toBe('no-referrer')
    expect(f.write).toHaveBeenCalledWith({
      ...session,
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
    expect(
      (await f.handler(new Request(`${identity.site}/api/rblocks/preview`)))
        .status,
    ).toBe(401)
    expect(
      (
        await f.handler(
          new Request(
            `${identity.site}/api/rblocks/preview?accessToken=t&at=invalid`,
          ),
        )
      ).status,
    ).toBe(400)
    expect(
      (
        await f.handler(
          new Request(
            `${identity.site}/api/rblocks/preview?accessToken=t&next=//evil.test`,
          ),
        )
      ).status,
    ).toBe(400)
    f.authorize.mockRejectedValue(new PreviewAccessError())
    expect(
      (
        await f.handler(
          new Request(`${identity.site}/api/rblocks/preview?accessToken=t`),
        )
      ).status,
    ).toBe(401)
    expect(f.write).not.toHaveBeenCalled()
    expect(f.enable).not.toHaveBeenCalled()
  })

  test('rechecks access on settings updates, clears pins, and refuses cross-origin changes', async () => {
    const f = fixture()
    expect(
      (
        await f.handler(
          post({
            action: 'settings',
            at: '2030-01-01T00:00:00Z',
            next: '/about',
          }),
        )
      ).status,
    ).toBe(303)
    expect(f.authorize).toHaveBeenCalledWith('token')
    expect(f.write).toHaveBeenCalledWith({
      ...session,
      context: { at: '2030-01-01T00:00:00Z', variants: [] },
    })
    expect(
      (await f.handler(post({ action: 'exit' }, 'https://evil.test'))).status,
    ).toBe(403)
    expect(f.disable).not.toHaveBeenCalled()
    expect(
      (await f.handler(post({ action: 'exit', next: '/about' }))).status,
    ).toBe(303)
    expect(f.disable).toHaveBeenCalledOnce()
  })

  test('opening live exits preview after authorization', async () => {
    const f = fixture()
    expect(
      (
        await f.handler(
          new Request(
            `${identity.site}/api/rblocks/preview?accessToken=t&source=live&next=/about`,
          ),
        )
      ).status,
    ).toBe(303)
    expect(f.authorize).toHaveBeenCalledWith('t')
    expect(f.disable).toHaveBeenCalledOnce()
    expect(f.write).not.toHaveBeenCalled()
  })

  test('rejects unsupported methods without reading or modifying a session', async () => {
    const f = fixture()
    const result = await f.handler(
      new Request(`${identity.site}/api/rblocks/preview`, { method: 'DELETE' }),
    )
    expect(result.status).toBe(405)
    expect(result.headers.get('allow')).toBe('GET, POST')
    expect(f.read).not.toHaveBeenCalled()
    expect(f.disable).not.toHaveBeenCalled()
  })

  test.each<Record<string, string>>([
    { action: 'unknown' },
    { action: 'settings', at: 'invalid' },
    { action: 'exit', next: '//other.test' },
  ])(
    'rejects invalid mutations before touching a session: %j',
    async (values) => {
      const f = fixture()
      expect((await f.handler(post(values))).status).toBe(400)
      expect(f.read).not.toHaveBeenCalled()
      expect(f.write).not.toHaveBeenCalled()
      expect(f.disable).not.toHaveBeenCalled()
    },
  )

  test('settings require a session but exit remains available after expiry', async () => {
    const f = fixture()
    f.read.mockResolvedValue(null)
    expect((await f.handler(post({ action: 'settings' }))).status).toBe(401)
    expect(f.write).not.toHaveBeenCalled()
    expect((await f.handler(post({ action: 'exit' }))).status).toBe(303)
    expect(f.disable).toHaveBeenCalledOnce()
  })

  test('catches asynchronous authorization failures in both entry and settings handlers', async () => {
    const f = fixture()
    f.authorize.mockRejectedValue(new PreviewAccessError())
    expect((await f.handler(post({ action: 'settings' }))).status).toBe(401)
    expect(
      (
        await f.handler(
          new Request(
            `${identity.site}/api/rblocks/preview?accessToken=t&source=live`,
          ),
        )
      ).status,
    ).toBe(401)
    expect(f.write).not.toHaveBeenCalled()
    expect(f.disable).not.toHaveBeenCalled()
  })

  test('treats malformed form data as a bad request and propagates unexpected errors', async () => {
    const f = fixture()
    expect(
      (
        await f.handler(
          new Request(`${identity.site}/api/rblocks/preview`, {
            method: 'POST',
            headers: { origin: identity.site },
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
