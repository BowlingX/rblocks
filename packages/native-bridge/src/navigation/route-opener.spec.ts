import { expect, it, vi } from 'vitest'

import { createRouteOpener } from './route-opener.js'

function opener() {
  const states: object[] = []
  const navigate = (state: object) => {
    states.push(state)
    return Promise.resolve()
  }
  return { opener: createRouteOpener(), states, navigate }
}

it('settles an opening once its route rendered', async () => {
  const { opener: routes, states, navigate } = opener()
  const opening = routes.open(navigate)
  await Promise.resolve()
  expect(routes.rendered(states[0])).toBe(true)
  await expect(opening).resolves.toBeUndefined()
})

it('settles openings a later route took the place of', async () => {
  const { opener: routes, states, navigate } = opener()
  const first = routes.open(navigate)
  const second = routes.open(navigate)
  await Promise.resolve()
  expect(routes.rendered(states[1])).toBe(true)
  await expect(Promise.all([first, second])).resolves.toHaveLength(2)
  expect(routes.rendered(states[0])).toBe(false)
})

it('settles nothing for a route no opening rendered', async () => {
  const { opener: routes, states, navigate } = opener()
  const settled = vi.fn()
  void routes.open(navigate).then(settled)
  await Promise.resolve()
  expect(routes.rendered(null)).toBe(false)
  expect(routes.rendered({ nativeRouteOpening: 'other' })).toBe(false)
  expect(routes.rendered({})).toBe(false)
  await new Promise((resolve) => setTimeout(resolve))
  expect(settled).not.toHaveBeenCalled()
  expect(routes.rendered(states[0])).toBe(true)
  await vi.waitFor(() => expect(settled).toHaveBeenCalledOnce())
})
