import { expect, it, vi } from 'vitest'

import { createRouteOpener } from './route-opener.js'

function opener() {
  const release = vi.fn()
  const hold = vi.fn(() => release)
  const states: object[] = []
  const navigate = (state: object) => {
    states.push(state)
    return Promise.resolve()
  }
  return { opener: createRouteOpener(hold), hold, release, states, navigate }
}

it('settles an opening once its route rendered and holds back what follows', async () => {
  const { opener: routes, hold, release, states, navigate } = opener()
  const opening = routes.open(navigate)
  await Promise.resolve()
  expect(hold).not.toHaveBeenCalled()
  routes.rendered(states[0])
  expect(hold).toHaveBeenCalledOnce()
  expect(await opening).toBe(release)
})

it('settles openings a later route took the place of', async () => {
  const { opener: routes, hold, states, navigate } = opener()
  const first = routes.open(navigate)
  const second = routes.open(navigate)
  await Promise.resolve()
  routes.rendered(states[1])
  await expect(Promise.all([first, second])).resolves.toHaveLength(2)
  expect(hold).toHaveBeenCalledOnce()
})

it('settles nothing for a route no opening rendered', async () => {
  const { opener: routes, hold, states, navigate } = opener()
  const settled = vi.fn()
  void routes.open(navigate).then(settled)
  await Promise.resolve()
  routes.rendered(null)
  routes.rendered({ nativeRouteOpening: 'other' })
  routes.rendered({})
  await new Promise((resolve) => setTimeout(resolve))
  expect(settled).not.toHaveBeenCalled()
  expect(hold).not.toHaveBeenCalled()
  routes.rendered(states[0])
  await vi.waitFor(() => expect(settled).toHaveBeenCalledOnce())
})
