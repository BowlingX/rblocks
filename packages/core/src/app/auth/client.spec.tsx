import type { PropsWithChildren } from 'react'

import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { recordNavigations, requestUrl } from './__tests__/navigation-mock.js'
import { AuthClientProvider, useAuthClient, useRedirecting } from './client.js'

const wrapper = ({ children }: PropsWithChildren) => (
  <AuthClientProvider baseURL="http://localhost/api/auth">
    {children}
  </AuthClientProvider>
)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('auth client', () => {
  it('keeps one client across re-renders', () => {
    const { result, rerender } = renderHook(useAuthClient, { wrapper })
    const first = result.current

    rerender()

    expect(result.current).toBe(first)
  })

  it('resolves a request that never reaches the server as a NETWORK_ERROR result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    )
    const { result } = renderHook(useAuthClient, { wrapper })

    const response = await result.current.twoFactor.disable({
      password: 'secret',
    })

    expect(response.error).toMatchObject({ status: 503, code: 'NETWORK_ERROR' })
  })

  it('re-reads the session after a password reauthentication', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ status: true }))),
    )
    const { result } = renderHook(useAuthClient, { wrapper })
    const sessionSignal = result.current.$store.atoms['$sessionSignal']!
    const before: unknown = sessionSignal.get()

    await result.current.reauthenticate({ password: 'secret' })

    expect(sessionSignal.get()).toBe(!before)
  })

  it('flags the page as redirecting once a response names a redirect', async () => {
    const url = 'dev.example.app:/cb?code=c'
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(
          Response.json(
            requestUrl(input).pathname.endsWith('/leave')
              ? { redirect: true, url }
              : { url },
          ),
        ),
      ),
    )
    recordNavigations()
    const { result } = renderHook(
      () => ({ client: useAuthClient(), redirecting: useRedirecting() }),
      { wrapper },
    )

    await result.current.client.$fetch('/stay')
    expect(result.current.redirecting).toBe(false)

    await result.current.client.$fetch('/leave')
    await waitFor(() => expect(result.current.redirecting).toBe(true))
  })
})
