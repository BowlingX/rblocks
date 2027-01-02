import type { DecorationSet } from '@tiptap/pm/view'

import { Plugin, type Transaction } from '@tiptap/pm/state'
import { Mapping, StepMap } from '@tiptap/pm/transform'

// Shared positions hold on to the character before them, so text typed at a caret goes after it.
class CaretMapping extends Mapping {
  override map(position: number) {
    return super.mapResult(position, -1).pos
  }

  override mapResult(position: number) {
    const result = super.mapResult(position, -1)
    return result.deletedAcross ? result : StepMap.empty.mapResult(result.pos)
  }
}

function withCaretMapping(tr: Transaction) {
  const mapping = new CaretMapping(tr.mapping.maps)
  return Object.create(tr, { mapping: { value: mapping } }) as Transaction
}

/** Keeps the carets and selections of others where they are while the local user types at them. */
export function withAnchoredCarets(plugin: Plugin<DecorationSet>) {
  const { state } = plugin.spec
  if (!state) return plugin
  return new Plugin<DecorationSet>({
    ...plugin.spec,
    state: {
      ...state,
      apply(tr, ...rest) {
        return state.apply.call(plugin, withCaretMapping(tr), ...rest)
      },
    },
  })
}
