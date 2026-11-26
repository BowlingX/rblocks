'use client'

import { useCallback, useEffect, useRef } from 'react'

import { useQuery } from '@apollo/client/react'

import type { AssetKind } from '#cms/assets'
import type { AssetUploadConfigValue } from '#cms/assets/upload/index.js'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { assetCategoryForMime } from '#cms/assets'
import { useFailureToast } from '#errors/use-failure-toast.js'

import { AssetUploadConfigQuery } from '../upload/operations.js'
import { messages } from './asset-gallery-dialog.lang.js'

function maxOrderIndex(items: readonly AssetGalleryItemFragment[]) {
  let max: string | null = null
  for (const item of items) {
    if (max === null || item.orderIndex > max) max = item.orderIndex
  }
  return max
}

function limitedTo(
  config: AssetUploadConfigValue | undefined,
  accept: readonly AssetKind[] | undefined,
) {
  if (!config || !accept) return config
  const kinds = new Set(accept)
  return {
    ...config,
    acceptedTypes: config.acceptedTypes.filter((type) => {
      const kind = assetCategoryForMime(type.mimeType)
      return kind != null && kinds.has(kind)
    }),
  }
}

/** Upload config for a writable gallery, limited to the `accept` media kinds; a failed config load is reported once. */
export function useUploadConfig(skip: boolean, accept?: readonly AssetKind[]) {
  const notifyFailure = useFailureToast(messages.uploadConfigError)
  const { data, error, loading } = useQuery(AssetUploadConfigQuery, { skip })

  const notified = useRef(false)
  useEffect(() => {
    if (!error || notified.current) return
    notified.current = true
    notifyFailure(error)
  }, [error, notifyFailure])

  return {
    config: limitedTo(data?.assetUploadConfig, accept),
    loading: loading && data === undefined,
  }
}

/** Where new uploads land: the open folder, ordered after its last item. */
export function useUploadSeed(
  folderId: string | null,
  items: readonly AssetGalleryItemFragment[],
) {
  const folderIdRef = useRef(folderId)
  const seedOrderIndexRef = useRef<string | null>(null)
  useEffect(() => {
    folderIdRef.current = folderId
  }, [folderId])
  useEffect(() => {
    seedOrderIndexRef.current = maxOrderIndex(items)
  }, [items])

  const getParentId = useCallback(() => folderIdRef.current, [])
  const getSeedOrderIndex = useCallback(() => seedOrderIndexRef.current, [])
  return { getParentId, getSeedOrderIndex }
}
