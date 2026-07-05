'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'

import { useErrorMessage } from '#errors/use-error-message.js'

import type { AssetMetadataFormValues } from './asset-metadata-schema.js'

import { UpdateAssetMetadataMutation } from '../operations.js'
import { splitFormData } from './asset-metadata-schema.js'

export function useAssetMetadataSubmit(assetRowId: string) {
  const resolveError = useErrorMessage()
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
      } catch (error) {
        setSubmitError(resolveError(error))
      }
    },
    [assetRowId, resolveError, updateMetadata],
  )

  return { dirty, markDirty, loading, submitError, clearState, handleSubmit }
}
