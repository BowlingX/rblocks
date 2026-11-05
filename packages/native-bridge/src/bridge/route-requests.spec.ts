import type { DataRouter } from 'react-router'

import { expect, it, vi } from 'vitest'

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

const settles = async (promise: Promise<unknown>) => {
  const settled = vi.fn()
  void promise.then(settled, settled)
  await new Promise((resolve) => setTimeout(resolve))
  return settled.mock.calls.length > 0
}

it('holds requests until routes serve them, then opens the latest', async () => {
  const requests = createRouteRequests()
  const first = requests.open(route('n1'))
  const second = requests.open(route('n2'))
  const { shown, session } = sessionRouter()
  expect(requests.serve(() => session)).toBe(session.router)
  expect(shown).toEqual([{ treeRowId: 'n2', opening: 2 }])
  expect(await settles(first)).toBe(false)
  expect(requests.rendered(0)).toBe(false)
  expect(requests.rendered(2)).toBe(true)
  await expect(Promise.all([first, second])).resolves.toHaveLength(2)
  expect(requests.rendered(2)).toBe(false)
})

it('opens later requests right away and keeps its router for the next routes', async () => {
  const requests = createRouteRequests()
  const { shown, session } = sessionRouter()
  const create = vi.fn(() => session)
  requests.serve(create)
  const opening = requests.open(route('n1'))
  expect(requests.serve(create)).toBe(session.router)
  expect(create).toHaveBeenCalledOnce()
  expect(shown).toEqual([{ treeRowId: 'n1', opening: 1 }])
  expect(requests.rendered(1)).toBe(true)
  await expect(opening).resolves.toBeUndefined()
})

it('refuses what the router refuses, with the requests it held before', async () => {
  const requests = createRouteRequests()
  const held = requests.open(route('n1'))
  const { session } = sessionRouter()
  const refused = new Error('rejected')
  session.navigate.mockRejectedValueOnce(refused)
  const latest = requests.open(route('n2'))
  requests.serve(() => session)
  await expect(latest).rejects.toBe(refused)
  await expect(held).rejects.toBe(refused)
})

it('refuses the requests that did not render and lets the router go as the session ends', async () => {
  const requests = createRouteRequests()
  const waiting = requests.open(route('n1'))
  const first = sessionRouter()
  requests.serve(() => first.session)
  requests.close()
  await expect(waiting).rejects.toMatchObject({ code: 'internal' })
  expect(first.session.router.dispose).toHaveBeenCalledOnce()
  expect(requests.rendered(1)).toBe(false)
  const next = sessionRouter()
  expect(requests.serve(() => next.session)).toBe(next.session.router)
})
