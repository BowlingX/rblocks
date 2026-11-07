import type { PropsWithChildren } from 'react'

import { act, renderHook, waitFor } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  recordNavigations,
  requestUrl,
} from '#app/auth/__tests__/navigation-mock.js'
import { AuthClientProvider } from '#app/auth/client.jsx'

import { useConsentDecision } from './use-consent-decision.js'

const REQUESTED = 'client_id=abc&scope=content%3Aread&state=s&sig=first'
const RESIGNED =
  'client_id=abc&scope=content%3Aread+content%3Awrite&state=s&sig=second'
const CALLBACK = 'http://client.example/cb?code=c&state=s'

const wrapper = ({ children }: PropsWithChildren) => (
  <IntlProvider locale="en">
    <AuthClientProvider baseURL="http://localhost/api/auth">
      {children}
    </AuthClientProvider>
  </IntlProvider>
)

function stubBackend() {
  const consentBodies: Array<Record<string, unknown>> = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const { pathname } = requestUrl(input)
      if (pathname.endsWith('/oauth2/authorize')) {
        return Response.json({
          redirect: true,
          url: `http://localhost/?${RESIGNED}`,
        })
      }
      if (pathname.endsWith('/oauth2/consent')) {
        consentBodies.push(JSON.parse(String(init?.body)))
        return Response.json({ redirect: true, url: CALLBACK })
      }
      return Response.json(null)
    }),
  )
  return consentBodies
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useConsentDecision', () => {
  it('consents to extra scopes on a re-signed request without leaving the page first', async () => {
    const consentBodies = stubBackend()
    const navigations = recordNavigations()
    const { result } = renderHook(() => useConsentDecision(REQUESTED), {
      wrapper,
    })

    act(() => result.current.onAccept(['content:read', 'content:write']))

    await waitFor(() => expect(navigations).toEqual([CALLBACK]))
    expect(consentBodies).toEqual([
      {
        accept: true,
        scope: 'content:read content:write',
        oauth_query: RESIGNED,
      },
    ])
  })

  it('declines without naming any scope', async () => {
    const consentBodies = stubBackend()
    const navigations = recordNavigations()
    const { result } = renderHook(() => useConsentDecision(REQUESTED), {
      wrapper,
    })

    act(() => result.current.onDeny())

    await waitFor(() => expect(navigations).toEqual([CALLBACK]))
    expect(consentBodies).toEqual([{ accept: false, oauth_query: REQUESTED }])
  })
})
