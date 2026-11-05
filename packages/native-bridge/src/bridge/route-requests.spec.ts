import type { DataRouter } from 'react-router'

import { afterEach, expect, it, vi } from 'vitest'

import type { RouteOpen } from '#protocol'

import { createRouteRequests } from './route-requests.js'

const route = (treeRowId: string): RouteOpen => ({
  treeRowId,
  kind: 'document',
  variantId: null,
  richtext: null,
})

function sessionRouter() {
  const shown: { treeRowId: string | null; opening: number }[] = []
  const router = { dispose: vi.fn() } as unknown as DataRouter
  const navigate = vi.fn(async (opened: RouteOpen, opening: number) => {
    shown.push({ treeRowId: opened.treeRowId, opening })
  })
  return { shown, session: { router, navigate } }
}

function shownRoutes() {
  const requests = createRouteRequests()
  const onChange = vi.fn()
  const unsubscribe = requests.subscribe(onChange)
  const first = sessionRouter()
  requests.serve(() => first.session)
  return { requests, onChange, unsubscribe, first }
}

const settles = async (promise: Promise<unknown>) => {
  const settled = vi.fn()
  void promise.then(settled, settled)
  await new Promise((resolve) => setTimeout(resolve))
  return settled.mock.calls.length > 0
}

afterEach(() => {
  vi.useRealTimers()
})

it('holds requests until routes serve them, then opens the latest', async () => {
  const requests = createRouteRequests()
  requests.subscribe(() => {})
  const first = requests.open(route('n1'))
  const second = requests.open(route('n2'))
  const { shown, session } = sessionRouter()
  requests.serve(() => session)
  expect(requests.router()).toBe(session.router)
  expect(shown).toEqual([{ treeRowId: 'n2', opening: 2 }])
  expect(await settles(first)).toBe(false)
  expect(requests.rendered(0)).toBe(false)
  expect(requests.rendered(2)).toBe(true)
  await expect(Promise.all([first, second])).resolves.toHaveLength(2)
  expect(requests.rendered(2)).toBe(false)
})

it('opens later requests right away and keeps its router for the next routes', async () => {
  const { requests, onChange, first } = shownRoutes()
  const create = vi.fn(() => sessionRouter().session)
  const opening = requests.open(route('n1'))
  requests.serve(create)
  expect(create).not.toHaveBeenCalled()
  expect(onChange).toHaveBeenCalledOnce()
  expect(first.shown).toEqual([{ treeRowId: 'n1', opening: 1 }])
  expect(requests.rendered(1)).toBe(true)
  await expect(opening).resolves.toBeUndefined()
})

it('refuses what the router refuses, with the requests it held before', async () => {
  const requests = createRouteRequests()
  requests.subscribe(() => {})
  const held = requests.open(route('n1'))
  const { session } = sessionRouter()
  const refused = new Error('rejected')
  session.navigate.mockRejectedValueOnce(refused)
  const latest = requests.open(route('n2'))
  requests.serve(() => session)
  await expect(latest).rejects.toBe(refused)
  await expect(held).rejects.toBe(refused)
})

it('refuses requests while no routes show them, and shows them as routes come back', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { requests, unsubscribe, first } = shownRoutes()
  unsubscribe()
  const refusal = requests.open(route('n1')).catch((error: unknown) => error)
  vi.runAllTimers()
  expect(await refusal).toMatchObject({ code: 'rejected' })
  const kept = requests.open(route('n2'))
  requests.subscribe(() => {})
  vi.runAllTimers()
  expect(first.shown.at(-1)).toEqual({ treeRowId: 'n2', opening: 2 })
  expect(requests.rendered(2)).toBe(true)
  await expect(kept).resolves.toBeUndefined()
})

it('refuses requests no routes showed within the time of the first, however many follow', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const { requests, unsubscribe } = shownRoutes()
  unsubscribe()
  const first = requests.open(route('n1')).catch((error: unknown) => error)
  vi.advanceTimersByTime(3000)
  const later = requests.open(route('n2')).catch((error: unknown) => error)
  vi.advanceTimersByTime(2000)
  expect(await first).toMatchObject({ code: 'rejected' })
  expect(await later).toMatchObject({ code: 'rejected' })
})

it('refuses the requests that did not render, lets the router go as the session ends and serves a new one', async () => {
  const { requests, onChange, first } = shownRoutes()
  const waiting = requests.open(route('n1'))
  requests.close()
  await expect(waiting).rejects.toMatchObject({ code: 'internal' })
  expect(first.session.router.dispose).toHaveBeenCalledOnce()
  expect(requests.router()).toBeNull()
  expect(onChange).toHaveBeenCalledTimes(2)
  expect(requests.rendered(1)).toBe(false)
  const next = sessionRouter()
  requests.serve(() => next.session)
  expect(requests.router()).toBe(next.session.router)
})
