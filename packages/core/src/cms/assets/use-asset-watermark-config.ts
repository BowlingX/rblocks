'use client'

import { useQuery } from '@apollo/client/react'

import { AssetWatermarkConfigQuery } from '#fields/asset/operations.js'

/** The server's watermark config. `config` stays `undefined` while `skip` is set and after a failed request, so a form still renders without the watermark group. */
export function useAssetWatermarkConfig(skip = false) {
  const { data, loading } = useQuery(AssetWatermarkConfigQuery, { skip })
  return { config: data?.assetWatermarkConfig, loading }
}
