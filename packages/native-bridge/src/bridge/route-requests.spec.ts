import { afterEach, expect, it, vi } from 'vitest'

import type { RouteOpen } from '#protocol'

import { createRouteRequests } from './route-requests.js'

const route = (treeRowId: string): RouteOpen => ({
  treeRowId,
  kind: 'document',
  variantId: null,
  richtext: null,
})

function routes() {
  const shown: { treeRowId: string | null; state: object }[] = []
  const navigate = vi.fn(async (opened: RouteOpen, state: object) => {
    shown.push({ treeRowId: opened.treeRowId, state })
  })
  return { shown, navigate }
}

afterEach(() => {
  vi.useRealTimers()
})

const treeRowIds = (shown: { treeRowId: string | null }[]) =>
  shown.map(({ treeRowId }) => treeRowId)

const settles = async (promise: Promise<unknown>) => {
  const settled = vi.fn()
  void promise.then(settled, settled)
  await new Promise((resolve) => setTimeout(resolve))
  return settled.mock.calls.length > 0
}

it('holds requests until routes serve them and settles each once its route rendered', async () => {
  const requests = createRouteRequests()
  const early = requests.open(route('n1'))
  const { shown, navigate } = routes()
  requests.serve(navigate, null)
  const late = requests.open(route('n2'))
  expect(treeRowIds(shown)).toEqual(['n1', 'n2'])
  expect(await settles(early)).toBe(false)
  expect(requests.rendered(shown[0]?.state)).toBe(true)
  await expect(early).resolves.toBeUndefined()
  expect(await settles(late)).toBe(false)
})

it('settles the requests a later route took the place of, and nothing for other states', async () => {
  const requests = createRouteRequests()
  const { shown, navigate } = routes()
  requests.serve(navigate, null)
  const first = requests.open(route('n1'))
  const second = requests.open(route('n2'))
  expect(requests.rendered(null)).toBe(false)
  expect(requests.rendered({ nativeRouteOpening: 'other' })).toBe(false)
  expect(requests.rendered(shown[1]?.state)).toBe(true)
  await expect(Promise.all([first, second])).resolves.toHaveLength(2)
  expect(requests.rendered(shown[0]?.state)).toBe(false)
})

it('opens a request again with the next routes once its routes stopped before it rendered', async () => {
  const requests = createRouteRequests()
  const first = routes()
  const stop = requests.serve(first.navigate, null)
  const opening = requests.open(route('n1'))
  stop()
  const next = routes()
  requests.serve(next.navigate, null)
  expect(next.shown).toEqual(first.shown)
  expect(await settles(opening)).toBe(false)
  expect(requests.rendered(next.shown[0]?.state)).toBe(true)
  await expect(opening).resolves.toBeUndefined()
})

it('passes on what the serving routes refuse, but not the failures of routes that stopped', async () => {
  const requests = createRouteRequests()
  const refused = new Error('rejected')
  requests.serve(() => Promise.reject(refused), null)
  await expect(requests.open(route('n1'))).rejects.toBe(refused)
  const stopped = Promise.withResolvers<void>()
  const stop = requests.serve(() => stopped.promise, null)
  const opening = requests.open(route('n2'))
  stop()
  stopped.reject(new Error('disposed'))
  expect(await settles(opening)).toBe(false)
})

it('refuses the requests that did not render as the session ends', async () => {
  const requests = createRouteRequests()
  const waiting = requests.open(route('n1'))
  const { shown, navigate } = routes()
  requests.serve(navigate, null)
  requests.close()
  await expect(waiting).rejects.toMatchObject({ code: 'internal' })
  expect(requests.rendered(shown[0]?.state)).toBe(false)
})

it('opens only the latest request, and none the routes show already', async () => {
  const requests = createRouteRequests()
  const first = requests.open(route('n1'))
  const second = requests.open(route('n2'))
  const { shown, navigate } = routes()
  const stop = requests.serve(navigate, null)
  expect(treeRowIds(shown)).toEqual(['n2'])
  stop()
  const next = routes()
  requests.serve(next.navigate, shown[0]?.state)
  expect(next.shown).toEqual([])
  expect(requests.rendered(shown[0]?.state)).toBe(true)
  await expect(Promise.all([first, second])).resolves.toHaveLength(2)
})

it('opens the request before the latest once the routes refused the latest', async () => {
  const requests = createRouteRequests()
  const refused = new Error('rejected')
  const first = requests.open(route('n1'))
  const second = requests.open(route('n2'))
  const { shown, navigate } = routes()
  navigate.mockRejectedValueOnce(refused)
  requests.serve(navigate, null)
  await expect(second).rejects.toBe(refused)
  expect(navigate.mock.calls.map(([opened]) => opened.treeRowId)).toEqual([
    'n2',
    'n1',
  ])
  expect(requests.rendered(shown[0]?.state)).toBe(true)
  await expect(first).resolves.toBeUndefined()
})

it('settles nothing for the location state of another session', async () => {
  const requests = createRouteRequests()
  const previous = createRouteRequests()
  const { shown, navigate } = routes()
  requests.serve(navigate, null)
  previous.serve(navigate, null)
  const opening = requests.open(route('n1'))
  void previous.open(route('n1'))
  expect(requests.rendered(shown[1]?.state)).toBe(false)
  const next = routes()
  requests.serve(next.navigate, shown[1]?.state)
  expect(treeRowIds(next.shown)).toEqual(['n1'])
  expect(requests.rendered(shown[0]?.state)).toBe(true)
  await expect(opening).resolves.toBeUndefined()
})

it('refuses the requests when no routes serve shortly after the last stopped, and new ones until routes serve again', async () => {
  vi.useFakeTimers()
  const requests = createRouteRequests()
  let refused: unknown = null
  requests.open(route('n1')).catch((error: unknown) => {
    refused = error
  })
  requests.serve(routes().navigate, null)()
  await vi.advanceTimersByTimeAsync(500)
  const stop = requests.serve(routes().navigate, null)
  await vi.advanceTimersByTimeAsync(1000)
  expect(refused).toBeNull()
  stop()
  await vi.advanceTimersByTimeAsync(1000)
  expect(refused).toMatchObject({
    message: 'The routes stopped before the route rendered',
  })
  await expect(requests.open(route('n2'))).rejects.toThrow(
    'No routes open the route',
  )
  const { shown, navigate } = routes()
  requests.serve(navigate, null)
  void requests.open(route('n3'))
  expect(treeRowIds(shown)).toEqual(['n3'])
})
