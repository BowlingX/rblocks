'use client'

import { useState } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { useDeferredDestroy } from '#utils/use-deferred-destroy.js'

import {
  createAssetUppy,
  type AssetUploadConfigValue,
  type AssetUppy,
  type CreateAssetUppyOptions,
} from './create-asset-uppy.js'

export type UseAssetUppyOptions = Pick<
  CreateAssetUppyOptions,
  'getParentId' | 'getSeedOrderIndex' | 'replaces'
>

export function useAssetUppy(
  config: AssetUploadConfigValue,
  options?: UseAssetUppyOptions,
): AssetUppy {
  const client = useApolloClient()
  const intl = useIntl()
  const [uppy] = useState(() =>
    createAssetUppy({ client, config, intl, ...options }),
  )
  useDeferredDestroy(uppy)
  return uppy
}
