'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useApolloClient } from '@apollo/client/react'

import { RenameAssetNodeMutation } from '#cms/asset-tree/operations.js'
import { ErrorCode } from '#errors/codes.js'
import { extractErrorCode } from '#errors/extract-error-code.js'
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
  /** The asset revision the form was seeded from; a save fails once the asset moved on. */
  revision: number
  onSaved: (revision: number) => void
}

interface SubmitError {
  message: string
  /** Someone else changed the asset; reloading it re-seeds the form. */
  conflict: boolean
}

function useSaveChanges({
  nodeId,
  assetId,
  saved,
  revision,
  onSaved,
}: AssetEditTarget) {
  const client = useApolloClient()
  return useCallback(
    (formData: AssetMetadataFormValues) => {
      const { name, metadata } = pendingChanges(formData, saved)
      return Promise.allSettled([
        name !== null &&
          client.mutate({
            mutation: RenameAssetNodeMutation,
            variables: { rowId: nodeId, name },
          }),
        metadata !== null &&
          client
            .mutate({
              mutation: UpdateAssetMetadataMutation,
              variables: { assetId, revision, ...metadata },
            })
            .then(({ data }) => {
              const result = data?.updateAssetMetadata?.result
              if (result) onSaved(result.revision)
              return result
            }),
      ])
    },
    [saved, nodeId, assetId, revision, onSaved, client],
  )
}

export function useAssetEditSubmit(target: AssetEditTarget) {
  const describeError = useErrorMessage()
  const save = useSaveChanges(target)
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()
  const [submitError, setSubmitError] = useState<SubmitError | null>(null)

  const clearState = useCallback(() => {
    setSubmitError(null)
    clearExtraErrors()
  }, [clearExtraErrors])

  const handleSubmit = useCallback(
    async (event: IChangeEvent<AssetMetadataFormValues>) => {
      if (!event.formData) return
      setSubmitError(null)
      setSubmitting(true)
      const [renamed, updated] = await save(event.formData)
      setSubmitting(false)
      if (renamed.status === 'rejected') {
        setExtraErrors(
          fieldErrorSchema(describeError(renamed.reason), NAME_KEY),
        )
      }
      if (updated.status === 'rejected') {
        setSubmitError({
          message: describeError(updated.reason),
          conflict:
            extractErrorCode(updated.reason) === ErrorCode.AssetConflict,
        })
      }
    },
    [save, describeError, setExtraErrors, setSubmitting],
  )

  return {
    clearExtraErrors,
    submitting,
    submitError,
    extraErrors,
    clearState,
    handleSubmit,
  }
}
