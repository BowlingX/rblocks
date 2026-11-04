import { expect, it, vi } from 'vitest'

import type { RouteOpen } from '#protocol'

import { createRouteRequests } from './route-requests.js'

const route = (treeRowId: string): RouteOpen => ({
  treeRowId,
  kind: 'document',
  variantId: null,
  richtext: null,
})

it('holds requests until routes serve them, then hands each on', async () => {
  const requests = createRouteRequests()
  const early = requests.open(route('n1'))
  const opened: string[] = []
  const stop = requests.serve(async ({ treeRowId }) => {
    opened.push(treeRowId ?? '')
  })
  await expect(early).resolves.toBeUndefined()
  await requests.open(route('n2'))
  expect(opened).toEqual(['n1', 'n2'])
  stop()
  const late = vi.fn()
  void requests.open(route('n3')).then(late)
  await new Promise((resolve) => setTimeout(resolve))
  expect(late).not.toHaveBeenCalled()
  expect(opened).toEqual(['n1', 'n2'])
})

it('passes on what the routes answer', async () => {
  const requests = createRouteRequests()
  const refused = new Error('rejected')
  requests.serve(() => Promise.reject(refused))
  await expect(requests.open(route('n1'))).rejects.toBe(refused)
})

it('refuses the waiting requests as the session ends', async () => {
  const requests = createRouteRequests()
  const waiting = requests.open(route('n1'))
  requests.close()
  await expect(waiting).rejects.toMatchObject({ code: 'internal' })
})
