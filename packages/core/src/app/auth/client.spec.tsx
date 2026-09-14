import type { PropsWithChildren } from 'react'

import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthClientProvider, useAuthClient } from './client.js'

const wrapper = ({ children }: PropsWithChildren) => (
  <AuthClientProvider baseURL="http://localhost/api/auth">
    {children}
  </AuthClientProvider>
)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('auth client', () => {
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
})
