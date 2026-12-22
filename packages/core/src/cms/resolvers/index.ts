import type { NamedResolver } from '#cms'

import { ASSET_RESOLVER_NAME, createAssetResolver } from '#fields'

import {
  type BuiltinResolversOptions,
  createAssetDeliveryFetcher,
} from './asset-delivery.js'

export type { BuiltinResolversOptions }
export { deliveryByVariant, readAssetDelivery } from './asset-delivery.js'
export { createCollectionResolver } from '#fields/collection-query/resolver.js'
export { documentFieldProblems } from '#fields/document-query/registered.js'
export { createDocumentResolver } from '#fields/document-query/resolver.js'
export { declaredIn } from '#fields/list-field/resolver.js'

/** The resolvers built-in fields depend on; register them next to the app's own. */
export function createBuiltinResolvers(
  options: BuiltinResolversOptions,
): NamedResolver[] {
  return [
    {
      name: ASSET_RESOLVER_NAME,
      adapter: createAssetResolver(createAssetDeliveryFetcher(options)),
    },
  ]
}
