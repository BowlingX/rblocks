'use client'

import { useCallback, useEffect, useRef } from 'react'

import { useSubscription } from '@apollo/client/react'

import { useOnSocketReconnect } from '#cms/apollo/socket-reconnected.js'
import { AssetTreeChangedSubscription } from '#cms/asset-tree/operations.js'
import { useTimeout } from '#utils/use-timeout.js'

import { AssetChangedSubscription } from '../upload/operations.js'

const INVALIDATE_DEBOUNCE_MS = 300

interface UseAssetGalleryRefreshOptions {
  skip?: boolean
  onInvalidate: () => void
}

export function useAssetGalleryRefresh({
  skip = false,
  onInvalidate,
}: UseAssetGalleryRefreshOptions) {
  const { schedule } = useTimeout()
  const onInvalidateRef = useRef(onInvalidate)
  useEffect(() => {
    onInvalidateRef.current = onInvalidate
  }, [onInvalidate])

  const scheduleInvalidate = useCallback(
    () => schedule(() => onInvalidateRef.current(), INVALIDATE_DEBOUNCE_MS),
    [schedule],
  )

  useOnSocketReconnect(() => {
    if (!skip) scheduleInvalidate()
  })

  useSubscription(AssetTreeChangedSubscription, {
    skip,
    ignoreResults: true,
    onData({ data }) {
      if (data.data?.assetTreeChanged?.event) scheduleInvalidate()
    },
  })

  useSubscription(AssetChangedSubscription, {
    skip,
    ignoreResults: true,
    onData({ data }) {
      const changed = data.data?.assetChanged
      if (changed?.event && !changed.asset?.replacesAssetId) {
        scheduleInvalidate()
      }
    },
  })
}
