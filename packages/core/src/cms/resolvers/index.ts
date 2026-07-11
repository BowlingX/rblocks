import type { ExternalResolverRegistry } from '#cms'

import { ASSET_RESOLVER_NAME, createAssetResolver } from '#fields'

import {
  type BuiltinResolversOptions,
  createAssetDeliveryFetcher,
} from './asset-delivery.js'

export type { BuiltinResolversOptions }

export function createBuiltinResolvers(
  options: BuiltinResolversOptions,
): ExternalResolverRegistry {
  return {
    [ASSET_RESOLVER_NAME]: createAssetResolver(
      createAssetDeliveryFetcher(options),
    ),
  }
}
