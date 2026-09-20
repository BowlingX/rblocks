'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'

import type { AssetFieldValue } from '#fields/asset/types.js'

import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { useErrorMessage } from '#errors/use-error-message.js'
import { ASSET_RESOLVER_NAME } from '#fields/asset/control-names.js'
import { toAssetMarkers } from '#fields/asset/helpers.js'

import type { AssetMetadataFormValues } from './asset-metadata-schema.js'

import { UpdateAssetMetadataMutation } from '../operations.js'
import { splitFormData } from './asset-metadata-schema.js'

export function useAssetMetadataSubmit(assetRowId: string) {
  const resolveError = useErrorMessage()
  const externalDataStore = useDocumentNavigation()?.externalDataStore
  const [updateMetadata, { loading }] = useMutation(UpdateAssetMetadataMutation)
  const [dirty, setDirty] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const markDirty = useCallback(() => setDirty(true), [])

  const clearState = useCallback(() => {
    setDirty(false)
    setSubmitError(null)
  }, [])

  const handleSubmit = useCallback(
    async (event: IChangeEvent<AssetMetadataFormValues>) => {
      const values = event.formData
      if (!values) return
      setSubmitError(null)
      try {
        await updateMetadata({
          variables: { assetId: assetRowId, ...splitFormData(values) },
        })
        setDirty(false)
        // Note: This is a bit of an odd side effect here, however the alternatives, e.g.
        // refreshing assets on any asset change, causes too much socket traffic and is not worth it.
        externalDataStore?.refreshResolver(ASSET_RESOLVER_NAME, (input) =>
          toAssetMarkers(input as AssetFieldValue[] | null).some(
            (item) => item.id === assetRowId,
          ),
        )
      } catch (error) {
        setSubmitError(resolveError(error))
      }
    },
    [assetRowId, externalDataStore, resolveError, updateMetadata],
  )

  return { dirty, markDirty, loading, submitError, clearState, handleSubmit }
}
