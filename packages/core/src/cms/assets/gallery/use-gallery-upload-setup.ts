'use client'

import { useCallback, useEffect, useRef } from 'react'

import { useQuery } from '@apollo/client/react'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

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

/** Upload config for a writable gallery; a failed config load is reported once. */
export function useUploadConfig(skip: boolean) {
  const notifyFailure = useFailureToast(messages.uploadConfigError)
  const { data, error } = useQuery(AssetUploadConfigQuery, { skip })

  const notified = useRef(false)
  useEffect(() => {
    if (!error || notified.current) return
    notified.current = true
    notifyFailure(error)
  }, [error, notifyFailure])

  return data?.assetUploadConfig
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
