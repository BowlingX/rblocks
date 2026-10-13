'use client'

import { useState } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { useDeferredDestroy } from '#utils/use-deferred-destroy.js'

import {
  createAssetUppy,
  type AssetUploadConfigValue,
  type AssetUppy,
} from './create-asset-uppy.js'

export interface UseAssetUppyOptions {
  getParentId?: () => string | null
  getSeedOrderIndex?: () => string | null
}

export function useAssetUppy(
  config: AssetUploadConfigValue,
  options?: UseAssetUppyOptions,
): AssetUppy {
  const client = useApolloClient()
  const intl = useIntl()
  const [uppy] = useState(() =>
    createAssetUppy({
      client,
      config,
      intl,
      getParentId: options?.getParentId,
      getSeedOrderIndex: options?.getSeedOrderIndex,
    }),
  )
  useDeferredDestroy(uppy)
  return uppy
}
