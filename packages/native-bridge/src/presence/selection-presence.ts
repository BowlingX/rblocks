import {
  createEditingPresence,
  EDITING_FIELD,
  type EditingHold,
} from '@rblocks/core/sync/awareness'

interface EditingAwareness {
  setLocalStateField: (field: string, value: unknown) => void
}

/** Claims the selected nodes as edited in `doc`: a claim the selection replaced stays for the hold time, `release` withdraws them all. */
export function selectionPresence(awareness: EditingAwareness, doc: string) {
  const presence = createEditingPresence(awareness, doc)
  let hold: EditingHold | null = null
  return {
    claim(nodeIds: readonly string[]) {
      const replaced = hold
      hold =
        nodeIds.length > 0
          ? presence.hold(nodeIds.map((node) => ({ node })))
          : null
      replaced?.settle()
    },
    release() {
      presence.dispose()
      awareness.setLocalStateField(EDITING_FIELD, null)
    },
  }
}
