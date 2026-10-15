import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { REAUTH_POPUP_MESSAGE } from './reauth-popup-contract.js'
import { startProviderReauth } from './start-provider-reauth.js'

const USER_ID = 'user-a'
const SSO_URL = 'https://idp.example/authorize?x=1'

function makePopup() {
  return {
    closed: false,
    close: vi.fn(function (this: { closed: boolean }) {
      this.closed = true
    }),
    focus: vi.fn(),
    location: { replace: vi.fn() },
  }
}

function makeClient(overrides: Record<string, unknown> = {}) {
  return {
    $fetch: vi.fn().mockResolvedValue({ data: { url: SSO_URL }, error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
    ...overrides,
  } as never
}

function postFromPopup(
  popup: unknown,
  nonce: string,
  error: string | null = null,
) {
  window.dispatchEvent(
    new MessageEvent('message', {
      origin: window.location.origin,
      source: popup as Window,
      data: { type: REAUTH_POPUP_MESSAGE, nonce, error },
    }),
  )
}

function nonceFrom(client: { $fetch: ReturnType<typeof vi.fn> }) {
  const { callbackURL } = client.$fetch.mock.calls[0]![1].body
  return new URL(callbackURL).searchParams.get('reauth-nonce')!
}

let popup: ReturnType<typeof makePopup>

beforeEach(() => {
  popup = makePopup()
  vi.stubGlobal(
    'open',
    vi.fn(() => popup),
  )
})

afterEach(() => {
  // The popup handle is module state; leaving one open would make the next
  // call short-circuit as busy.
  popup.closed = true
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('startProviderReauth', () => {
  it('opens the popup before the sign-in request, so the blocker never fires', async () => {
    const client = makeClient()
    const pending = startProviderReauth(client, 'google', USER_ID)

    const open = window.open as unknown as ReturnType<typeof vi.fn>
    const fetched = (client as unknown as { $fetch: ReturnType<typeof vi.fn> })
      .$fetch
    expect(open).toHaveBeenCalledWith(
      'about:blank',
      'rblocks-reauth',
      expect.stringContaining('popup=1'),
    )
    expect(open.mock.invocationCallOrder[0]).toBeLessThan(
      fetched.mock.invocationCallOrder[0]!,
    )

    await vi.waitFor(() => expect(popup.location.replace).toHaveBeenCalled())
    postFromPopup(popup, nonceFrom(client as never))
    await expect(pending).resolves.toEqual({ status: 'confirmed' })
  })

  it('reports a blocked popup without issuing the request', async () => {
    vi.stubGlobal(
      'open',
      vi.fn(() => null),
    )
    const client = makeClient()

    await expect(
      startProviderReauth(client, 'google', USER_ID),
    ).resolves.toEqual({ status: 'blocked' })
    expect(
      (client as unknown as { $fetch: unknown }).$fetch,
    ).not.toHaveBeenCalled()
  })

  it('sends the same url for the success and error callbacks', async () => {
    const client = makeClient()
    const pending = startProviderReauth(client, 'google', USER_ID)
    await vi.waitFor(() => expect(popup.location.replace).toHaveBeenCalled())

    const body = (client as unknown as { $fetch: ReturnType<typeof vi.fn> })
      .$fetch.mock.calls[0]![1].body
    expect(body.callbackURL).toBe(body.errorCallbackURL)
    expect(body.providerId).toBe('google')
    expect(body.additionalParams).toEqual({ prompt: 'login', max_age: '0' })

    postFromPopup(popup, nonceFrom(client as never))
    await pending
  })

  it('closes the popup when the server refuses to start', async () => {
    const client = makeClient({
      $fetch: vi.fn().mockResolvedValue({ data: null, error: { status: 403 } }),
    })

    await expect(
      startProviderReauth(client, 'google', USER_ID),
    ).resolves.toEqual({ status: 'failed', error: null })
    expect(popup.close).toHaveBeenCalled()
  })

  it('navigates the popup with replace, never assign', async () => {
    const client = makeClient()
    const pending = startProviderReauth(client, 'google', USER_ID)
    await vi.waitFor(() =>
      expect(popup.location.replace).toHaveBeenCalledWith(SSO_URL),
    )
    postFromPopup(popup, nonceFrom(client as never))
    await pending
  })

  it('relays an error the provider came back with', async () => {
    const client = makeClient()
    const pending = startProviderReauth(client, 'google', USER_ID)
    await vi.waitFor(() => expect(popup.location.replace).toHaveBeenCalled())

    postFromPopup(popup, nonceFrom(client as never), 'PROVIDER_DISABLED')

    await expect(pending).resolves.toEqual({
      status: 'failed',
      error: 'PROVIDER_DISABLED',
    })
  })

  it('refuses when the popup signed in as a different account', async () => {
    const client = makeClient({
      getSession: vi
        .fn()
        .mockResolvedValue({ data: { user: { id: 'user-b' } } }),
    })
    const pending = startProviderReauth(client, 'google', USER_ID)
    await vi.waitFor(() => expect(popup.location.replace).toHaveBeenCalled())

    postFromPopup(popup, nonceFrom(client as never))

    await expect(pending).resolves.toEqual({
      status: 'failed',
      error: 'SSO_IDENTITY_MISMATCH',
    })
  })
})

describe('startProviderReauth message checks', () => {
  it.each([
    [
      'a foreign origin',
      (nonce: string) =>
        new MessageEvent('message', {
          origin: 'https://evil.example',
          source: popup as unknown as Window,
          data: { type: REAUTH_POPUP_MESSAGE, nonce, error: null },
        }),
    ],
    [
      'another window on our origin',
      (nonce: string) =>
        new MessageEvent('message', {
          origin: window.location.origin,
          source: {} as Window,
          data: { type: REAUTH_POPUP_MESSAGE, nonce, error: null },
        }),
    ],
    [
      'a replayed or guessed nonce',
      () =>
        new MessageEvent('message', {
          origin: window.location.origin,
          source: popup as unknown as Window,
          data: {
            type: REAUTH_POPUP_MESSAGE,
            nonce: 'not-the-nonce',
            error: null,
          },
        }),
    ],
    [
      'a foreign message shape',
      () =>
        new MessageEvent('message', {
          origin: window.location.origin,
          source: popup as unknown as Window,
          data: { type: 'something-else', nonce: 'x' },
        }),
    ],
  ])('ignores %s', async (_label, build) => {
    vi.useFakeTimers()
    const client = makeClient()
    const pending = startProviderReauth(client, 'google', USER_ID)
    await vi.waitFor(() => expect(popup.location.replace).toHaveBeenCalled())

    window.dispatchEvent(build(nonceFrom(client as never)))

    popup.closed = true
    await vi.advanceTimersByTimeAsync(1200)
    await expect(pending).resolves.toEqual({ status: 'cancelled' })
  })
})

describe('startProviderReauth abandonment', () => {
  it('reports cancelled once the popup is closed', async () => {
    vi.useFakeTimers()
    const client = makeClient()
    const pending = startProviderReauth(client, 'google', USER_ID)
    await vi.waitFor(() => expect(popup.location.replace).toHaveBeenCalled())

    popup.closed = true
    await vi.advanceTimersByTimeAsync(1200)

    await expect(pending).resolves.toEqual({ status: 'cancelled' })
  })

  it('lets a message that raced the close still win', async () => {
    vi.useFakeTimers()
    const client = makeClient()
    const pending = startProviderReauth(client, 'google', USER_ID)
    await vi.waitFor(() => expect(popup.location.replace).toHaveBeenCalled())
    const nonce = nonceFrom(client as never)

    popup.closed = true
    await vi.advanceTimersByTimeAsync(600)
    postFromPopup(popup, nonce)
    await vi.advanceTimersByTimeAsync(600)

    await expect(pending).resolves.toEqual({ status: 'confirmed' })
  })
})
