import { describe, expect, test, vi } from 'vitest'

import {
  PreviewRefusedError,
  renewPreview,
  submitPreviewSettings,
} from './submit-settings.js'

const variant = '10000000-0000-4000-8000-000000000001'

function fixture(responses: Response[]) {
  const forms: Record<string, FormDataEntryValue>[] = []
  const fetcher = vi.fn<typeof fetch>(async (_url, options) => {
    if (options?.body instanceof FormData)
      forms.push(Object.fromEntries(options.body))
    return responses.shift()!
  })
  const data = new FormData()
  data.set('action', 'settings')
  data.set('mode', 'date')
  data.set('at', '2030-01-01T12:00:00Z')
  return {
    fetcher,
    forms,
    options: {
      action: 'https://site.test/api/rblocks/preview',
      authUrl: 'https://auth.test/api/auth/',
      site: 'https://site.test',
      context: { at: null, variants: [variant] },
      data,
    },
  }
}

describe('applying preview settings', () => {
  test('does not renew a valid preview session', async () => {
    const { options, fetcher } = fixture([
      Response.json({ next: '/page?x=1#anchor' }),
    ])
    await expect(submitPreviewSettings(options, fetcher)).resolves.toBe(
      'https://site.test/page?x=1#anchor',
    )
    expect(fetcher).toHaveBeenCalledOnce()
    expect(fetcher).toHaveBeenCalledWith(
      options.action,
      expect.objectContaining({
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
        redirect: 'error',
      }),
    )
  })

  test('renews through the editor cookie with the last-known context, then sends the same settings again', async () => {
    const { options, fetcher, forms } = fixture([
      new Response(null, { status: 401 }),
      Response.json({ token: 'fresh-token' }),
      Response.json({ next: '/', expiresIn: 300 }),
      Response.json({ next: '/page' }),
    ])
    await expect(submitPreviewSettings(options, fetcher)).resolves.toBe(
      'https://site.test/page',
    )
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      'https://auth.test/api/auth/preview-token',
      expect.objectContaining({
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ site: options.site }),
      }),
    )
    const settings = Object.fromEntries(options.data)
    expect(forms).toEqual([
      settings,
      { action: 'renew', accessToken: 'fresh-token', variant },
      settings,
    ])
  })

  test.each([401, 403])(
    'ends preview when the editor login refuses (%s)',
    async (status) => {
      const { options, fetcher } = fixture([
        new Response(null, { status: 401 }),
        new Response(null, { status }),
      ])
      await expect(
        submitPreviewSettings(options, fetcher),
      ).rejects.toBeInstanceOf(PreviewRefusedError)
      expect(fetcher).toHaveBeenCalledTimes(2)
    },
  )

  test.each([
    new Response(null, { status: 503 }),
    new Response(null, { status: 429 }),
    Response.json({}),
  ])(
    'keeps preview when the editor login is unavailable: %#',
    async (response) => {
      const { options, fetcher } = fixture([
        new Response(null, { status: 401 }),
        response,
      ])
      const failure = await submitPreviewSettings(options, fetcher).catch(
        (error: unknown) => error,
      )
      expect(failure).toBeInstanceOf(Error)
      expect(failure).not.toBeInstanceOf(PreviewRefusedError)
      expect(fetcher).toHaveBeenCalledTimes(2)
    },
  )

  test.each([400, 403, 500])(
    'does not renew for unrelated errors (%s)',
    async (status) => {
      const { options, fetcher } = fixture([new Response(null, { status })])
      const failure = await submitPreviewSettings(options, fetcher).catch(
        (error: unknown) => error,
      )
      expect(failure).not.toBeInstanceOf(PreviewRefusedError)
      expect(fetcher).toHaveBeenCalledOnce()
    },
  )

  test('rejects an external redirect', async () => {
    const { options, fetcher } = fixture([
      Response.json({ next: '//other.test' }),
    ])
    await expect(submitPreviewSettings(options, fetcher)).rejects.toThrow(
      'no page on the site',
    )
  })
})

describe('renewing the preview session', () => {
  const target = {
    action: 'https://site.test/api/rblocks/preview',
    authUrl: 'https://auth.test/api/auth',
    site: 'https://site.test',
    context: { at: '2030-01-01T12:00:00Z', variants: [] },
  }

  test('posts a renewal with a freshly minted token and the fallback context, answering the seconds left', async () => {
    const fetcher = vi.fn<typeof fetch>()
    fetcher
      .mockResolvedValueOnce(Response.json({ token: 'fresh-token' }))
      .mockResolvedValueOnce(Response.json({ next: '/', expiresIn: 42 }))
    await expect(renewPreview(target, fetcher)).resolves.toBe(42)
    const body = fetcher.mock.calls[1]?.[1]?.body as FormData
    expect(Object.fromEntries(body)).toEqual({
      action: 'renew',
      accessToken: 'fresh-token',
      at: target.context.at,
    })
  })

  test('reports a refused session as refused', async () => {
    const fetcher = vi.fn<typeof fetch>()
    fetcher
      .mockResolvedValueOnce(Response.json({ token: 'fresh-token' }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    await expect(renewPreview(target, fetcher)).rejects.toBeInstanceOf(
      PreviewRefusedError,
    )
  })
})
