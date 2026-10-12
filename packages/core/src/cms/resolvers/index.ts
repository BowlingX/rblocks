import type { NamedResolver } from '#cms'

import { ASSET_RESOLVER_NAME, createAssetResolver } from '#fields'

import {
  type BuiltinResolversOptions,
  createAssetDeliveryFetcher,
} from './asset-delivery.js'

export type { BuiltinResolversOptions }
export {
  createCollectionResolver,
  declaredIn,
} from '#fields/collection-query/resolver.js'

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
