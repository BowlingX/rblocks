import type { Node as PMNode } from '@tiptap/pm/model'
import type { DecorationSet } from '@tiptap/pm/view'

import { Plugin, type Transaction } from '@tiptap/pm/state'
import { Mapping, StepMap } from '@tiptap/pm/transform'

// Shared positions at text hold on to the character before them, so text typed at a caret goes after it.
class CaretMapping extends Mapping {
  readonly #doc: PMNode

  constructor({ mapping, before }: Transaction) {
    super(mapping.maps)
    this.#doc = before
  }

  #sideOf(position: number, side?: number) {
    const { nodeBefore, nodeAfter } = this.#doc.resolve(position)
    return nodeBefore?.isText || nodeAfter?.isText ? -1 : side
  }

  override map(position: number, side?: number) {
    return super.mapResult(position, this.#sideOf(position, side)).pos
  }

  override mapResult(position: number, side?: number) {
    const result = super.mapResult(position, this.#sideOf(position, side))
    return result.deletedAcross ? result : StepMap.empty.mapResult(result.pos)
  }
}

function withCaretMapping(tr: Transaction) {
  const mapping = new CaretMapping(tr)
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
