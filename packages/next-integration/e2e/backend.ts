import type { BackendContext } from './backend/operations'

import { assetsHandler } from './backend/assets'
import { authHandlers } from './backend/auth'
import { collectionBatchHandler } from './backend/collection-batch'
import { collectionItemsHandler } from './backend/collection-items'
import { documentsHandler } from './backend/documents'
import { pageHandlers } from './backend/pages'
import { symbolHandlers } from './backend/symbols'
import { variantsHandler } from './backend/variants'

export { previewToken } from './backend/auth'
export { asArray } from './backend/graphql'
export {
  documentId,
  draftToken,
  site,
  summerVariantId,
  variantId,
} from './backend/constants'

/** The Next server and browser run normally; only backend HTTP is replaced. */
export function backendFixture() {
  const fixture: BackendContext = {
    state: { signedIn: true },
    calls: [],
    renewals: [],
  }
  return {
    ...fixture,
    handlers: [
      ...authHandlers(fixture),
      ...pageHandlers(fixture),
      ...symbolHandlers(fixture),
      variantsHandler(fixture),
      assetsHandler(fixture),
      documentsHandler(fixture),
      collectionBatchHandler(fixture),
      collectionItemsHandler(fixture),
    ],
  }
}
