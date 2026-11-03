import {
  ApolloClient,
  ApolloLink,
  execute,
  gql,
  InMemoryCache,
  Observable,
} from '@apollo/client'
import { afterEach, expect, it, vi } from 'vitest'

import {
  recoverSession,
  registerSessionRecovery,
} from '#app/session-expired/session-recovery.js'
import { UNAUTHENTICATED_CODE } from '#auth-actions'

import { sessionRecoveryLink } from './session-recovery-link.js'

vi.mock('#app/session-expired/session-expiry-reporter.js', () => ({
  reportPossibleSessionExpiry: vi.fn(() => Promise.resolve()),
}))

const QUERY = gql`
  query Viewer {
    viewer {
      id
    }
  }
`

const REFUSED = {
  data: null,
  errors: [
    { message: 'Not signed in', extensions: { code: UNAUTHENTICATED_CODE } },
  ],
}

const VIEWER = { data: { viewer: { id: 'u1' } } }

let unregister = () => {}

afterEach(() => {
  unregister()
  vi.clearAllMocks()
})

function serverAnswering(...answers: object[]) {
  const sent = vi.fn()
  const server = new ApolloLink(
    () =>
      new Observable((observer) => {
        sent()
        observer.next(answers.shift() ?? REFUSED)
        observer.complete()
      }),
  )
  const client = new ApolloClient({
    cache: new InMemoryCache(),
    link: ApolloLink.empty(),
  })
  const run = () =>
    new Promise((resolve, reject) => {
      execute(
        ApolloLink.from([sessionRecoveryLink(), server]),
        { query: QUERY },
        { client },
      ).subscribe({ next: resolve, error: reject })
    })
  return { sent, run }
}

it('retries an operation exactly once after the session was renewed', async () => {
  const recovery = vi.fn(() => Promise.resolve(true))
  unregister = registerSessionRecovery(recovery)
  const renewedOnce = serverAnswering(REFUSED, VIEWER)
  expect(await renewedOnce.run()).toEqual(VIEWER)
  expect(renewedOnce.sent).toHaveBeenCalledTimes(2)

  const stillRefused = serverAnswering(REFUSED, REFUSED)
  expect(await stillRefused.run()).toMatchObject(REFUSED)
  expect(stillRefused.sent).toHaveBeenCalledTimes(2)
  expect(recovery).toHaveBeenCalledTimes(2)
})

it('shares one renewal between concurrent failures', async () => {
  const { promise, resolve } = Promise.withResolvers<boolean>()
  const recovery = vi.fn(() => promise)
  unregister = registerSessionRecovery(recovery)
  const first = serverAnswering(REFUSED, VIEWER)
  const second = serverAnswering(REFUSED, VIEWER)
  const results = Promise.all([first.run(), second.run()])
  await vi.waitFor(() => expect(recovery).toHaveBeenCalledOnce())
  resolve(true)
  expect(await results).toEqual([VIEWER, VIEWER])
  expect(recovery).toHaveBeenCalledOnce()
})

it('fails as before without a renewal and does not retry', async () => {
  unregister = registerSessionRecovery(() => Promise.resolve(false))
  const server = serverAnswering(REFUSED, VIEWER)
  expect(await server.run()).toMatchObject(REFUSED)
  expect(server.sent).toHaveBeenCalledOnce()
})

it('reports a possible expiry to the web dialog without a recovery', async () => {
  const { reportPossibleSessionExpiry } =
    await import('#app/session-expired/session-expiry-reporter.js')
  const server = serverAnswering(REFUSED, VIEWER)
  expect(await server.run()).toMatchObject(REFUSED)
  expect(server.sent).toHaveBeenCalledOnce()
  expect(reportPossibleSessionExpiry).toHaveBeenCalledOnce()
  expect(recoverSession('graphql')).toBeNull()
})

it('passes other errors through', async () => {
  const recovery = vi.fn(() => Promise.resolve(true))
  unregister = registerSessionRecovery(recovery)
  const failed = { data: null, errors: [{ message: 'Boom' }] }
  const server = serverAnswering(failed)
  expect(await server.run()).toMatchObject(failed)
  expect(recovery).not.toHaveBeenCalled()
})
