import { useEffect } from 'react'

import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { cleanStores } from 'nanostores'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  recordNavigations,
  requestUrl,
} from '#app/auth/__tests__/navigation-mock.js'
import { AuthClientProvider, useAuthClient } from '#app/auth/client.jsx'
import { renderWithIntl } from '#app/intl/__tests__/intl-test-utils.jsx'

import { AuthorizeAppRoute } from './authorize-app-route.js'

vi.mock('#app/layouts/app-layout/login-screen.jsx', async () => {
  const { useAuthClient } = await import('#app/auth/client.jsx')
  return {
    LoginScreen: () => {
      const authClient = useAuthClient()
      const signIn = () =>
        void authClient.signIn.email({ email: 'a@b.c', password: 'secret' })
      return (
        <button type="button" onClick={signIn}>
          Sign in
        </button>
      )
    },
  }
})

const SIGNED_QUERY = '?client_id=app&scope=openid&state=s&sig=signed'
const CALLBACK = 'dev.example.app:/oauth/callback?code=c&state=s'

function stubBackend({ signedIn }: { signedIn: boolean }) {
  let session = signedIn
  const paths: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const { pathname } = requestUrl(input)
      paths.push(pathname)
      if (pathname.endsWith('/get-session')) {
        return Response.json(
          session
            ? { session: { id: 's' }, user: { id: 'u' }, permissions: [] }
            : null,
        )
      }
      if (pathname.endsWith('/sign-in/email')) {
        session = true
        return Response.json({ redirect: true, url: CALLBACK })
      }
      if (pathname.endsWith('/oauth2/consent')) {
        return Response.json({ redirect: true, url: CALLBACK })
      }
      if (pathname.endsWith('/oauth2/public-client')) {
        return Response.json({ client_id: 'app', client_name: 'App' })
      }
      if (pathname.endsWith('/client-scopes')) {
        return Response.json({ scopes: [] })
      }
      return Response.json(null)
    }),
  )
  return paths
}

/** Ends the session with its test. By itself it ends a second later, when jsdom may be gone. */
function SessionEnd() {
  const { session } = useAuthClient().$store.atoms
  useEffect(() => () => cleanStores(session), [session])
  return null
}

const renderRoute = () =>
  renderWithIntl(
    <AuthClientProvider baseURL="http://localhost/api/auth">
      <AuthorizeAppRoute />
      <SessionEnd />
    </AuthClientProvider>,
  )

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('AuthorizeAppRoute', () => {
  it('leaves for the redirect a sign-in answers with without loading the consent screen', async () => {
    const paths = stubBackend({ signedIn: false })
    const navigations = recordNavigations(SIGNED_QUERY)
    renderRoute()

    fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }))

    await waitFor(() =>
      expect(
        paths.filter((path) => path.endsWith('/get-session')),
      ).toHaveLength(2),
    )
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)))
    expect(navigations).toEqual([CALLBACK])
    expect(paths).not.toContain('/api/auth/client-scopes')
    expect(screen.queryByRole('button', { name: 'Authorize' })).toBeNull()
  })

  it('keeps the consent screen of a signed-in visit while its decision redirects', async () => {
    stubBackend({ signedIn: true })
    const navigations = recordNavigations(SIGNED_QUERY)
    renderRoute()

    fireEvent.click(await screen.findByRole('button', { name: 'Authorize' }))

    await waitFor(() => expect(navigations).toEqual([CALLBACK]))
    expect(
      screen.getByRole('button', { name: 'Authorizing…' }),
    ).toBeInTheDocument()
  })
})
