import { describe, expect, test, vi } from 'vitest'

import { submitPreviewSettings } from './submit-settings.js'

function fixture(responses: Response[]) {
  const tokens: FormDataEntryValue[] = []
  const fetcher = vi.fn<typeof fetch>(async (_url, options) => {
    if (options?.body instanceof FormData) {
      tokens.push(options.body.get('accessToken') ?? '')
    }
    return responses.shift()!
  })
  const data = new FormData()
  data.set('action', 'settings')
  data.set('previewMode', 'date')
  data.set('at', '2030-01-01T12:00:00Z')
  return {
    fetcher,
    tokens,
    options: {
      action: 'https://site.test/api/rblocks/preview',
      authUrl: 'https://auth.test/api/auth/',
      site: 'https://site.test',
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

  test('renews through the editor cookie and retries the same settings once', async () => {
    const { options, fetcher, tokens } = fixture([
      new Response(null, { status: 401 }),
      Response.json({ token: 'fresh-token' }),
      Response.json({ next: '/page' }),
    ])
    await expect(submitPreviewSettings(options, fetcher)).resolves.toBe(
      'https://site.test/page',
    )
    expect(tokens).toEqual(['', 'fresh-token'])
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      'https://auth.test/api/auth/preview-token',
      expect.objectContaining({
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ site: options.site }),
      }),
    )
    expect(options.data.get('at')).toBe('2030-01-01T12:00:00Z')
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  test('stops after a failed retry', async () => {
    const { options, fetcher } = fixture([
      new Response(null, { status: 401 }),
      Response.json({ token: 'fresh-token' }),
      new Response(null, { status: 401 }),
    ])
    await expect(submitPreviewSettings(options, fetcher)).rejects.toMatchObject(
      { reason: 'renewalFailed' },
    )
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  test.each([new Response(null, { status: 401 }), Response.json({})])(
    'requires successful editor authentication and a token',
    async (response) => {
      const { options, fetcher } = fixture([
        new Response(null, { status: 401 }),
        response,
      ])
      await expect(
        submitPreviewSettings(options, fetcher),
      ).rejects.toMatchObject({ reason: 'renewalFailed' })
      expect(fetcher).toHaveBeenCalledTimes(2)
    },
  )

  test.each([400, 403, 500])(
    'does not retry unrelated errors (%s)',
    async (status) => {
      const { options, fetcher } = fixture([new Response(null, { status })])
      await expect(
        submitPreviewSettings(options, fetcher),
      ).rejects.toMatchObject({ reason: 'applyFailed' })
      expect(fetcher).toHaveBeenCalledOnce()
    },
  )

  test('reports expired access when renewal is not configured', async () => {
    const { options, fetcher } = fixture([new Response(null, { status: 401 })])
    await expect(
      submitPreviewSettings({ ...options, authUrl: undefined }, fetcher),
    ).rejects.toMatchObject({ reason: 'renewalFailed' })
    expect(fetcher).toHaveBeenCalledOnce()
  })

  test('rejects an external redirect', async () => {
    const { options, fetcher } = fixture([
      Response.json({ next: '//other.test' }),
    ])
    await expect(submitPreviewSettings(options, fetcher)).rejects.toMatchObject(
      { reason: 'applyFailed' },
    )
  })
})
