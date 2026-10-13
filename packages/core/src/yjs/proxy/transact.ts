import type { ConversionContext, MaterializeContext } from './types.js'

import { processPendingFragments } from './conversion.js'

export function transactConverting(
  config: MaterializeContext,
  write: (ctx: ConversionContext) => void,
) {
  config.doc.transact(() => {
    const ctx: ConversionContext = { pendingFragments: [] }
    write(ctx)
    processPendingFragments(ctx)
  })
}
