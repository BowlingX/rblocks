'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'

import { RenameAssetNodeMutation } from '#cms/asset-tree/operations.js'
import { useErrorMessage } from '#errors/use-error-message.js'
import { fieldErrorSchema, useFormSubmitState } from '#ui/form/json-form'

import type { AssetMetadataFormValues } from './asset-metadata-schema.js'

import { UpdateAssetMetadataMutation } from '../operations.js'
import { NAME_KEY, pendingChanges } from './asset-metadata-schema.js'

interface AssetEditTarget {
  nodeId: string
  assetId: string
  /** Form values of what is stored; a save writes only what differs from them. */
  saved: AssetMetadataFormValues
}

export function useAssetEditSubmit({
  nodeId,
  assetId,
  saved,
}: AssetEditTarget) {
  const describeError = useErrorMessage()
  const [rename] = useMutation(RenameAssetNodeMutation)
  const [updateMetadata] = useMutation(UpdateAssetMetadataMutation)
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()
  const [dirty, setDirty] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const markDirty = useCallback(() => {
    setDirty(true)
    clearExtraErrors()
  }, [clearExtraErrors])

  const clearState = useCallback(() => {
    setDirty(false)
    setSubmitError(null)
    clearExtraErrors()
  }, [clearExtraErrors])

  const handleSubmit = useCallback(
    async (event: IChangeEvent<AssetMetadataFormValues>) => {
      if (!event.formData) return
      const { name, metadata } = pendingChanges(event.formData, saved)
      setSubmitError(null)
      setSubmitting(true)
      const [renamed, updated] = await Promise.allSettled([
        name !== null && rename({ variables: { rowId: nodeId, name } }),
        metadata !== null &&
          updateMetadata({ variables: { assetId, ...metadata } }),
      ])
      setSubmitting(false)
      if (renamed.status === 'rejected') {
        setExtraErrors(
          fieldErrorSchema(describeError(renamed.reason), NAME_KEY),
        )
      }
      if (updated.status === 'rejected') {
        setSubmitError(describeError(updated.reason))
      }
      setDirty(renamed.status === 'rejected' || updated.status === 'rejected')
    },
    [
      saved,
      nodeId,
      assetId,
      rename,
      updateMetadata,
      describeError,
      setExtraErrors,
      setSubmitting,
    ],
  )

  return {
    dirty,
    markDirty,
    submitting,
    submitError,
    extraErrors,
    clearState,
    handleSubmit,
  }
}
