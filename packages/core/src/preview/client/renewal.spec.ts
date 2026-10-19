import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { scheduleRenewal } from './renewal.js'

const action = '/api/rblocks/preview'
const fetchMock = vi.fn<typeof fetch>()
const stops: (() => void)[] = []

const minted = () => Response.json({ token: 'fresh-token' })
const renewed = (expiresIn: number) => Response.json({ next: '/', expiresIn })
const unavailable = () => new Response(null, { status: 503 })
const renewals = () =>
  fetchMock.mock.calls.filter(([, init]) => init?.body instanceof FormData)

function open(expiresIn: number) {
  const onEnded = vi.fn()
  stops.push(
    scheduleRenewal({
      action,
      authUrl: 'https://auth.test/api/auth',
      session: { context: { at: null, variants: [] }, expiresIn },
      onEnded,
    }),
  )
  return onEnded
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  for (const stop of stops.splice(0)) stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('retries an unavailable renewal with a growing delay while the session lasts', async () => {
  fetchMock
    .mockResolvedValueOnce(unavailable())
    .mockRejectedValueOnce(new TypeError('fetch failed'))
    .mockResolvedValueOnce(minted())
    .mockResolvedValueOnce(renewed(900))
  const onEnded = open(300)
  await vi.advanceTimersByTimeAsync(240_000)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(15_000)
  expect(fetchMock).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(30_000)
  expect(renewals()).toHaveLength(1)
  expect(onEnded).not.toHaveBeenCalled()
})

test('ends preview once the next retry would outlast the session', async () => {
  fetchMock.mockImplementation(async () => unavailable())
  const onEnded = open(100)
  await vi.advanceTimersByTimeAsync(84_000)
  expect(onEnded).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1_000)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(onEnded).toHaveBeenCalledOnce()
})

test('ends preview at once when the editor login refuses', async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }))
  const onEnded = open(3600)
  await vi.advanceTimersByTimeAsync(3_540_000)
  expect(onEnded).toHaveBeenCalledOnce()
})

test('another tab follows a shared renewal', async () => {
  const listener = new BroadcastChannel(
    `rblocks-preview:${new URL(action, window.location.href).href}`,
  )
  const shared = new Promise((resolve) => {
    listener.addEventListener('message', resolve, { once: true })
  })
  fetchMock.mockImplementation(async (url) =>
    String(url).endsWith('/preview-token') ? minted() : renewed(900),
  )
  open(300)
  open(30)
  await vi.advanceTimersByTimeAsync(0)
  await shared
  await new Promise((resolve) => setImmediate(resolve))
  listener.close()
  await vi.advanceTimersByTimeAsync(300_000)
  expect(renewals()).toHaveLength(1)
})
