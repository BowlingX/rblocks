'use client'

import { useEffect, useRef, useState } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import {
  createAssetUppy,
  type AssetUploadConfigValue,
  type AssetUppy,
} from './create-asset-uppy.js'

export interface UseAssetUppyOptions {
  getParentId?: () => string | null
  getSeedOrderIndex?: () => string | null
}

// Destroy is deferred a tick and cancelled on effect re-run: strict mode
// replays effects without re-rendering, so a synchronous destroy would leave
// the replayed effect holding a dead instance.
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
  const destroyTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (destroyTimeout.current) clearTimeout(destroyTimeout.current)
    return () => {
      destroyTimeout.current = setTimeout(() => uppy.destroy(), 0)
    }
  }, [uppy])

  return uppy
}
