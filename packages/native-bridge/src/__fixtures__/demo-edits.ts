import { createSelectionStore } from '#selection'
import { BridgeError } from '#transport'

import { createDemoDocument } from './demo-document.js'

/** The demo document with a selection of its own. */
export function createDemoEdit() {
  return { ...createDemoDocument(), selection: createSelectionStore() }
}

/** The code `run` is refused with; null where it runs. */
export function refusal(run: () => unknown) {
  try {
    run()
  } catch (error) {
    if (error instanceof BridgeError) return error.code
    throw error
  }
  return null
}
