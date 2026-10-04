'use client'

import { useCallback, useEffect, useRef } from 'react'

import { useSubscription } from '@apollo/client/react'

import { useTimeout } from '#utils/use-timeout.js'

import { AssetTreeChangedSubscription } from '../../asset-tree/operations.js'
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

  useSubscription(AssetTreeChangedSubscription, {
    skip,
    onData({ data }) {
      if (data.data?.assetTreeChanged?.event) scheduleInvalidate()
    },
  })

  useSubscription(AssetChangedSubscription, {
    skip,
    onData({ data }) {
      if (data.data?.assetChanged?.event) scheduleInvalidate()
    },
  })
}
