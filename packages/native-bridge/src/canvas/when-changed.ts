import type { StoreApi } from 'zustand/vanilla'

/** Calls `then` whenever what `pick` takes from the store's state changes; returns the unsubscribe. */
export function whenChanged<State>(
  store: StoreApi<State>,
  pick: (state: State) => unknown,
  then: () => void,
) {
  return store.subscribe((state, previous) => {
    if (pick(state) !== pick(previous)) then()
  })
}
